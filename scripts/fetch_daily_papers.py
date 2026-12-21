#!/usr/bin/env python3
"""
每天自动从 arXiv 抓取最新英文期货/交易微观结构/期权/波动率相关论文，
调用 Gemini API 翻译总结成面向手工期货交易员的大白话干货，
并追加写入仓库的 data/daily-papers.json（自动去重）。

用法：
  日常云端运行（拉取最新 2 篇记在今天）：
    python scripts/fetch_daily_papers.py
  历史补录（按实际发布日期补录过去 30 天高相关论文）：
    python scripts/fetch_daily_papers.py --backfill-days 30 --per-day 1
"""

import argparse
import concurrent.futures
import datetime
import json
import os
import re
import sys
import time
import urllib.error
import urllib.request
import xml.etree.ElementTree as ET
from collections import defaultdict
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
DATA_FILE = REPO_ROOT / "data" / "daily-papers.json"

# 与期货手工交易高度相关的关键词及权重
RELEVANCE_KEYWORDS = {
    "futures": 6,
    "future": 3,
    "order book": 6,
    "limit order": 6,
    "order flow": 6,
    "microstructure": 5,
    "liquidity": 5,
    "intraday": 5,
    "high-frequency": 4,
    "volatility": 4,
    "option": 4,
    "options": 4,
    "gamma": 5,
    "hedging": 4,
    "commodity": 5,
    "commodities": 5,
    "index": 3,
    "nasdaq": 5,
    "s&p": 4,
    "gold": 4,
    "crude oil": 5,
    "momentum": 4,
    "mean reversion": 5,
    "price impact": 5,
    "market making": 4,
    "execution": 4,
    "slippage": 4,
    "stop-loss": 5,
    "tail risk": 4,
    "drawdown": 4,
    "regime": 4,
    "trend": 3,
    "trading": 3,
}

# 按优先级排列的可用 Gemini 模型列表（自动容错回退）
GEMINI_MODELS = [
    "gemini-3.5-flash-lite",
    "gemini-3.5-flash",
    "gemini-3-flash-preview",
    "gemini-flash-latest",
]

MAX_PAPERS_PER_RUN = int(os.environ.get("MAX_PAPERS_PER_RUN", "2"))


def get_beijing_today() -> datetime.date:
    tz_bj = datetime.timezone(datetime.timedelta(hours=8))
    return datetime.datetime.now(tz_bj).date()


def format_multiline_field(val) -> str:
    """将模型返回的字符串或列表统一规范为清晰编号文本，避免出现 ['...']。"""
    if isinstance(val, list):
        lines = []
        for idx, item in enumerate(val, start=1):
            text = str(item).strip()
            if not text:
                continue
            if re.match(r"^\d+[\.、\)]", text):
                lines.append(text)
            else:
                lines.append(f"{idx}. {text}")
        return "\n".join(lines)
    if val is None:
        return ""
    text = str(val).strip()
    # 兼容清理历史 Python list 字符串格式
    if text.startswith("['") and text.endswith("']"):
        try:
            import ast
            parsed = ast.literal_eval(text)
            if isinstance(parsed, list):
                return format_multiline_field(parsed)
        except Exception:
            pass
    return text


def fetch_arxiv_candidates(max_results: int = 50) -> list[dict]:
    url = (
        "https://export.arxiv.org/api/query?"
        "search_query=(cat:q-fin.TR+OR+cat:q-fin.ST+OR+cat:q-fin.RM+OR+cat:q-fin.PM)"
        f"&sortBy=submittedDate&sortOrder=descending&max_results={max_results}"
    )
    req = urllib.request.Request(
        url,
        headers={"User-Agent": "TradeLogPro-DailyPaperBot/1.0 (https://github.com/Ava-dev-spec/futures-journal)"},
    )
    with urllib.request.urlopen(req, timeout=45) as resp:
        xml_bytes = resp.read()

    root = ET.fromstring(xml_bytes)
    ns = {"atom": "http://www.w3.org/2005/Atom"}
    entries = []

    for entry in root.findall("atom:entry", ns):
        raw_id = (entry.findtext("atom:id", default="", namespaces=ns) or "").strip()
        title = re.sub(r"\s+", " ", (entry.findtext("atom:title", default="", namespaces=ns) or "").strip())
        summary = re.sub(r"\s+", " ", (entry.findtext("atom:summary", default="", namespaces=ns) or "").strip())
        published = (entry.findtext("atom:published", default="", namespaces=ns) or "").strip()[:10]
        authors = [
            (a.findtext("atom:name", default="", namespaces=ns) or "").strip()
            for a in entry.findall("atom:author", ns)
        ]
        if not title or not summary:
            continue

        abs_url = raw_id.replace("http://", "https://")
        arxiv_id_match = re.search(r"abs/([^v]+)", abs_url)
        arxiv_code = arxiv_id_match.group(1) if arxiv_id_match else abs_url

        haystack = f"{title} {summary}".lower()
        score = 0
        for kw, weight in RELEVANCE_KEYWORDS.items():
            if kw in haystack:
                score += weight

        entries.append(
            {
                "arxiv_code": arxiv_code,
                "url": abs_url,
                "title": title,
                "abstract": summary,
                "published": published,
                "authors": ", ".join(authors[:3]) + (" et al." if len(authors) > 3 else ""),
                "score": score,
            }
        )

    return entries


def call_gemini_summarize(paper: dict, api_key: str) -> dict:
    prompt = f"""你是一位拥有 15 年实盘经验的期货手工交易导师（熟悉纳指 NQ、标普 ES、黄金、大宗商品期货的盘口订单流、流动性、期权墙/Gamma 和波动率结构）。
下面是一篇最新的英文金融/交易领域学术论文，请你用**简体中文**把它提炼成适合手工期货交易员直接看懂、直接能用的实战研读卡片。

论文信息：
- 英文标题：{paper['title']}
- 作者：{paper['authors']}
- 发布日期：{paper['published']}
- 英文摘要：{paper['abstract']}

请严格只返回合法的 JSON 对象（不要 markdown 代码块包裹，不要额外文字），所有字符串字段请用纯文本换行分点，包含以下 5 个字段：
{{
  "title": "一句通俗直白的中文标题（18-32字，一眼看懂核心结论）",
  "tags": ["期货论文", "核心标签1", "核心标签2", "核心标签3"],
  "practicalImpact": "【最重要的部分】完全用接地气的大白话写（不要堆砌晦涩公式和学术黑话），直接告诉做手工期货交易的我：这篇论文对我看盘、入场时机、止损避坑、仓位节奏、或识别流动性陷阱到底有什么具体帮助？分 2-3 点（用 1. 2. 3. 换行）讲透。",
  "summary": "简明扼要分点总结这篇论文研究的核心问题、用了什么市场数据/方法、得出了哪 2-3 条最关键的实证结论（用 1. 2. 3. 换行）。",
  "actionItems": "给出 2-3 条盘中就能直接对照观察、或写进交易检查表的具体落地动作（纯字符串，用 1. 2. 3. 换行，不要返回数组）。"
}}"""

    payload = {
        "contents": [{"parts": [{"text": prompt}]}],
        "generationConfig": {
            "temperature": 0.4,
            "responseMimeType": "application/json",
        },
    }
    body = json.dumps(payload, ensure_ascii=False).encode("utf-8")

    last_err = None
    for model in GEMINI_MODELS:
        url = f"https://generativelanguage.googleapis.com/v1beta/models/{model}:generateContent"
        for attempt in range(3):
            req = urllib.request.Request(
                url,
                data=body,
                method="POST",
                headers={
                    "Content-Type": "application/json; charset=utf-8",
                    "x-goog-api-key": api_key,
                },
            )
            try:
                with urllib.request.urlopen(req, timeout=45) as resp:
                    data = json.loads(resp.read().decode("utf-8"))
                raw_text = data["candidates"][0]["content"]["parts"][0]["text"].strip()
                raw_text = re.sub(r"^```(?:json)?\s*", "", raw_text)
                raw_text = re.sub(r"\s*```$", "", raw_text)
                parsed = json.loads(raw_text)
                if parsed.get("title") and parsed.get("practicalImpact"):
                    print(f"[OK] ({model}) {paper['published']} -> {parsed['title']}")
                    return parsed
            except urllib.error.HTTPError as e:
                err_body = ""
                try:
                    err_body = e.read().decode("utf-8", errors="ignore")
                except Exception:
                    pass
                last_err = f"{model} HTTP {e.code}: {err_body[:180]}"
                if e.code in (429, 500, 503):
                    time.sleep(2 * (attempt + 1))
                    continue
                break
            except Exception as e:
                last_err = f"{model} Error: {e}"
                time.sleep(1)
                break

    raise RuntimeError(f"所有 Gemini 模型调用均失败: {last_err}")


def load_existing_papers() -> list[dict]:
    if not DATA_FILE.exists():
        return []
    try:
        with DATA_FILE.open("r", encoding="utf-8") as f:
            data = json.load(f)
            return data if isinstance(data, list) else []
    except Exception:
        return []


def save_papers(items: list[dict]) -> None:
    DATA_FILE.parent.mkdir(parents=True, exist_ok=True)
    with DATA_FILE.open("w", encoding="utf-8") as f:
        json.dump(items, f, ensure_ascii=False, indent=2)
        f.write("\n")


def build_entry(paper: dict, result: dict, date_str: str) -> dict:
    orig_label = f"{paper['title']} ({paper['authors']}, {paper['published']})"
    return {
        "id": f"paper-{date_str}-{paper['arxiv_code'].replace('/', '_').replace('.', '_')}",
        "date": date_str,
        "title": str(result.get("title", paper["title"])).strip(),
        "originalTitle": orig_label,
        "category": "论文研读",
        "tags": result.get("tags") if isinstance(result.get("tags"), list) else ["期货论文", "AI研读"],
        "source": paper["url"],
        "practicalImpact": format_multiline_field(result.get("practicalImpact", "")),
        "summary": format_multiline_field(result.get("summary", "")),
        "actionItems": format_multiline_field(result.get("actionItems", "")),
        "images": [],
    }


def main() -> int:
    parser = argparse.ArgumentParser(description="Fetch & summarize daily English futures papers")
    parser.add_argument("--backfill-days", type=int, default=0, help="补录过去 N 天按实际发布日期分布的高相关论文")
    parser.add_argument("--per-day", type=int, default=1, help="历史补录时每天最多收录几篇")
    parser.add_argument("--max-total", type=int, default=30, help="历史补录总篇数上限")
    args = parser.parse_args()

    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not api_key:
        print("错误：未检测到环境变量 GEMINI_API_KEY，请在 GitHub Repository Secrets 中配置。", file=sys.stderr)
        return 1

    today = get_beijing_today()
    today_str = today.strftime("%Y-%m-%d")

    existing = load_existing_papers()
    # 顺手规范已有条目的字段格式
    for item in existing:
        for k in ("practicalImpact", "summary", "actionItems"):
            if k in item:
                item[k] = format_multiline_field(item[k])

    existing_sources = {item.get("source", "").strip() for item in existing}
    existing_orig_titles = {item.get("originalTitle", "").strip().lower() for item in existing}

    if args.backfill_days > 0:
        cutoff = (today - datetime.timedelta(days=args.backfill_days)).strftime("%Y-%m-%d")
        print(f"[INFO] 补录模式：抓取过去 {args.backfill_days} 天（{cutoff} ~ {today_str}）高相关英文期货/交易论文...")
        candidates = fetch_arxiv_candidates(max_results=260)
        print(f"[INFO] 共获取 {len(candidates)} 篇候选论文。")

        by_date = defaultdict(list)
        for p in candidates:
            if p["published"] < cutoff:
                continue
            orig_label = f"{p['title']} ({p['authors']}, {p['published']})"
            if p["url"] in existing_sources or orig_label.lower() in existing_orig_titles:
                continue
            if p["score"] >= 6:
                by_date[p["published"]].append(p)

        selected = []
        for d in sorted(by_date.keys(), reverse=True):
            day_list = sorted(by_date[d], key=lambda x: x["score"], reverse=True)
            for p in day_list[: args.per_day]:
                selected.append((p, d))
                if len(selected) >= args.max_total:
                    break
            if len(selected) >= args.max_total:
                break

        print(f"[INFO] 覆盖 {len(by_date)} 个发布日，选中 {len(selected)} 篇高相关论文，开始并发调用 Gemini 总结...")
        added = []
        with concurrent.futures.ThreadPoolExecutor(max_workers=4) as executor:
            future_map = {
                executor.submit(call_gemini_summarize, p, api_key): (p, d)
                for p, d in selected
            }
            for fut in concurrent.futures.as_completed(future_map):
                p, d = future_map[fut]
                try:
                    res = fut.result()
                    added.append(build_entry(p, res, d))
                except Exception as exc:
                    print(f"[WARN] 跳过失败论文 {p['title']}: {exc}", file=sys.stderr)
    else:
        print(f"[INFO] 日常模式：获取最新英文期货/交易论文（北京时间日期：{today_str}）...")
        candidates = fetch_arxiv_candidates(max_results=45)
        candidates.sort(key=lambda x: (x["score"], x["published"]), reverse=True)

        selected = []
        for p in candidates:
            orig_label = f"{p['title']} ({p['authors']}, {p['published']})"
            if p["url"] in existing_sources or orig_label.lower() in existing_orig_titles:
                continue
            if p["score"] > 0:
                selected.append((p, today_str))
            if len(selected) >= MAX_PAPERS_PER_RUN:
                break

        added = []
        for idx, (p, d) in enumerate(selected, start=1):
            print(f"[INFO] ({idx}/{len(selected)}) 正在总结：{p['title']} (score={p['score']})")
            res = call_gemini_summarize(p, api_key)
            added.append(build_entry(p, res, d))
            time.sleep(1.5)

    merged = added + existing
    merged.sort(key=lambda x: (x.get("date", ""), x.get("id", "")), reverse=True)
    merged = merged[:500]
    save_papers(merged)
    print(f"[DONE] 本次新增 {len(added)} 篇论文，当前共收录 {len(merged)} 篇 -> {DATA_FILE}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
