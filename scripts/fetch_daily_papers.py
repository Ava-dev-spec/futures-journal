#!/usr/bin/env python3
"""
每天自动从 arXiv 抓取最新英文期货/交易微观结构/期权/波动率相关论文，
调用 Gemini API 翻译总结成面向手工期货交易员的大白话干货，
并追加写入仓库的 data/daily-papers.json（自动去重）。
"""

import datetime
import json
import os
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import xml.etree.ElementTree as ET
from pathlib import Path

REPO_ROOT = Path(__file__).resolve().parent.parent
DATA_FILE = REPO_ROOT / "data" / "daily-papers.json"

ARXIV_API_URL = (
    "https://export.arxiv.org/api/query?"
    "search_query=(cat:q-fin.TR+OR+cat:q-fin.ST+OR+cat:q-fin.RM+OR+cat:q-fin.PM)"
    "&sortBy=submittedDate&sortOrder=descending&max_results=45"
)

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
    "gemini-3.5-flash",
    "gemini-3.5-flash-lite",
    "gemini-3-flash-preview",
    "gemini-flash-latest",
]

MAX_PAPERS_PER_RUN = int(os.environ.get("MAX_PAPERS_PER_RUN", "2"))


def get_beijing_today_str() -> str:
    tz_bj = datetime.timezone(datetime.timedelta(hours=8))
    return datetime.datetime.now(tz_bj).strftime("%Y-%m-%d")


def fetch_arxiv_candidates() -> list[dict]:
    req = urllib.request.Request(
        ARXIV_API_URL,
        headers={"User-Agent": "TradeLogPro-DailyPaperBot/1.0 (https://github.com/Ava-dev-spec/futures-journal)"},
    )
    with urllib.request.urlopen(req, timeout=30) as resp:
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

        # 转为标准 https://arxiv.org/abs/... 链接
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

    entries.sort(key=lambda x: (x["score"], x["published"]), reverse=True)
    return entries


def call_gemini_summarize(paper: dict, api_key: str) -> dict:
    prompt = f"""你是一位拥有 15 年实盘经验的期货手工交易导师（熟悉纳指 NQ、标普 ES、黄金、大宗商品期货的盘口订单流、流动性、期权墙/Gamma 和波动率结构）。
下面是一篇最新的英文金融/交易领域学术论文，请你用**简体中文**把它提炼成适合手工期货交易员直接看懂、直接能用的实战研读卡片。

论文信息：
- 英文标题：{paper['title']}
- 作者：{paper['authors']}
- 发布日期：{paper['published']}
- 英文摘要：{paper['abstract']}

请严格只返回合法的 JSON 对象（不要 markdown 代码块包裹，不要额外文字），包含以下 5 个字段：
{{
  "title": "一句通俗直白的中文标题（20-35字，一眼看懂核心结论）",
  "tags": ["期货论文", "核心标签1", "核心标签2", "核心标签3"],
  "practicalImpact": "【最重要的部分】完全用接地气的大白话写（不要堆砌晦涩数学公式和学术黑话），直接告诉做手工期货交易的我：这篇论文对我看盘、入场时机、止损避坑、仓位节奏、或者识别假突破/流动性陷阱到底有什么具体帮助？分 2-3 点讲透。",
  "summary": "简明扼要分点总结这篇论文研究的核心问题、用了什么市场数据/方法、得出了哪 2-3 条最关键的实证结论。",
  "actionItems": "给出 2-3 条我今天/明天盘中就能直接对照观察、或写进交易检查表的具体落地动作。"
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
        for attempt in range(2):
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
                # 兜底清理可能存在的 markdown 代码块
                raw_text = re.sub(r"^```(?:json)?\s*", "", raw_text)
                raw_text = re.sub(r"\s*```$", "", raw_text)
                parsed = json.loads(raw_text)
                if parsed.get("title") and parsed.get("practicalImpact"):
                    print(f"[OK] 使用模型 {model} 完成总结: {parsed['title']}")
                    return parsed
            except urllib.error.HTTPError as e:
                err_body = ""
                try:
                    err_body = e.read().decode("utf-8", errors="ignore")
                except Exception:
                    pass
                last_err = f"{model} HTTP {e.code}: {err_body[:200]}"
                if e.code in (429, 500, 503):
                    time.sleep(3)
                    continue
                break
            except Exception as e:
                last_err = f"{model} Error: {e}"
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


def main() -> int:
    api_key = os.environ.get("GEMINI_API_KEY", "").strip()
    if not api_key:
        print("错误：未检测到环境变量 GEMINI_API_KEY，请在 GitHub Repository Secrets 中配置。", file=sys.stderr)
        return 1

    today_str = get_beijing_today_str()
    existing = load_existing_papers()
    existing_sources = {item.get("source", "").strip() for item in existing}
    existing_orig_titles = {item.get("originalTitle", "").strip().lower() for item in existing}

    print(f"[INFO] 正在从 arXiv 获取最新英文期货/交易论文（北京时间日期：{today_str}）...")
    candidates = fetch_arxiv_candidates()
    print(f"[INFO] 共获取 {len(candidates)} 篇候选论文，开始筛选未收录的高相关论文...")

    fresh_selected = []
    for p in candidates:
        orig_label = f"{p['title']} ({p['authors']}, {p['published']})"
        if p["url"] in existing_sources or orig_label.lower() in existing_orig_titles:
            continue
        # 优先选择相关度分值 > 0 的论文
        if p["score"] > 0:
            fresh_selected.append((p, orig_label))
        if len(fresh_selected) >= MAX_PAPERS_PER_RUN:
            break

    if not fresh_selected:
        print("[INFO] 暂无新的未收录高相关论文，跳过本次更新。")
        return 0

    added = []
    for idx, (paper, orig_label) in enumerate(fresh_selected, start=1):
        print(f"[INFO] ({idx}/{len(fresh_selected)}) 正在总结：{paper['title']} (score={paper['score']})")
        result = call_gemini_summarize(paper, api_key)
        entry = {
            "id": f"paper-{today_str}-{paper['arxiv_code'].replace('/', '_').replace('.', '_')}",
            "date": today_str,
            "title": result.get("title", paper["title"]).strip(),
            "originalTitle": orig_label,
            "category": "论文研读",
            "tags": result.get("tags") if isinstance(result.get("tags"), list) else ["期货论文", "AI研读"],
            "source": paper["url"],
            "practicalImpact": str(result.get("practicalImpact", "")).strip(),
            "summary": str(result.get("summary", "")).strip(),
            "actionItems": str(result.get("actionItems", "")).strip(),
            "images": [],
        }
        added.append(entry)
        time.sleep(1.5)

    # 新论文插到最前面，保留全部历史记录（最多保留最近 365 篇以保证网页轻快）
    merged = added + existing
    merged = merged[:365]
    save_papers(merged)
    print(f"[DONE] 成功写入 {len(added)} 篇最新期货论文到 {DATA_FILE}，当前共 {len(merged)} 篇。")
    return 0


if __name__ == "__main__":
    sys.exit(main())
