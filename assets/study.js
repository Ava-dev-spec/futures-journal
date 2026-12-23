const StudyLab = (() => {
  const lessons = [
    ["点值和跳值", "一跳值多少钱？", "每跳金额 = 最小跳动 × 每点价值", "NQ 一跳是 0.25 点，每点 20 美元，所以一跳 5 美元。两手反向走 8 跳，毛亏损是 2 × 8 × 5 = 80 美元。", "先问图上说的是点还是跳，再看交易的是 NQ 还是 MNQ。两者都走 1 点，一手金额相差十倍。"],
    ["仓位", "止损距离翻倍，手数怎么变？", "预算内手数 = 向下取整（单笔预算 ÷ 每手计划损失）", "一手计划损失 52 美元，预算 100 美元，只容纳 1 手。若止损加宽使一手损失超过 100，结果就是 0 手。", "还要另外核对保证金、同向仓位和跳空风险。止损成交价可能偏离计划。"],
    ["交易成本", "赢了两跳，为什么结算后还是亏？", "净收益 = 成交价差损益 − 各项费用", "一手 MNQ 赚两跳是 1 美元。假设买卖两侧费用合计 1.50 美元，净亏 0.50 美元。", "使用成交价时，滑点已体现在价格里。只有从理论价估算时才另减滑点。"],
    ["期望值", "经常赢和长期赚钱，差了哪一步？", "每笔期望 = 胜率 × 平均毛利 − 败率 × 平均毛亏 − 平均成本", "十笔中七笔赚 40，三笔亏 100，每笔费用 3。合计 280 − 300 − 30 = −50，平均每笔 −5。", "平手也计入总笔数。若输入已扣费的盈亏，费用填零。小样本均值会受几笔大单影响。"],
    ["打平胜率", "止盈是止损的两倍，要赢几次才不亏？", "打平胜率 =（平均毛亏 + 平均成本）÷（平均毛利 + 平均毛亏）", "每赢一笔毛赚 100，每输一笔毛亏 50，每笔成本 4。打平需要 54 ÷ 150 = 36%。", "假定只有赢和输两种结果。移动目标后实际命中率也会改变，要重新统计。"],
    ["R 倍数", "不同手数的交易怎样比较？", "本笔 R 倍数 = 最终净盈亏 ÷ 入场时计划风险金额", "一笔冒 50 美元风险赚 75，是 +1.5R。另一笔冒 200 风险赚 100，是 +0.5R。后者赚的钱多，前者每单位风险赚得多。", "分母在下单前固定。中途扩大止损后仍按原风险记账，才能看出有没有超支。"],
    ["回撤", "跌掉两成，涨两成能回本吗？", "从低点回本所需涨幅 = 回撤 ÷（1 − 回撤）", "账户从 100 降到 80，亏 20%。从 80 赚回 20，需上涨 25%。如果再涨 20%，只到 96。", "还要看高点到恢复花了多久。出入金会扭曲原始余额，需先调整。"],
    ["连败概率", "五连亏就能说明方法坏了吗？", "指定连续 n 笔都亏的概率 = 单笔亏损概率的 n 次方", "假设每笔独立且亏损概率固定为 50%，接下来五笔全亏的概率为 1 ÷ 32。观察一百笔，出现五连亏的位置远多于一个。", "重叠窗口彼此相关，不能把单个概率直接乘窗口数。同一行情中反复下单也常不独立。"],
    ["条件概率", "一声预警到底有多可信？", "预警后事件发生率 = 真预警次数 ÷ 全部预警次数", "100 天有 10 天大跌，预警抓住 8 天，又在普通日误报 18 次。听到预警后真跌的比例是 8 ÷ 26，约 31%。", "抓到八成大跌和八成预警都准确，分母完全不同。把漏报与误报各记一列。"],
    ["样本误差", "十次中七次，能把胜率定为七成吗？", "粗略标准误 = √[样本比例 ×（1 − 样本比例）÷ 独立样本数]", "同样是 60% 胜率，100 笔的粗略标准误约 4.9 个百分点，400 笔约 2.45 个百分点。样本翻四倍，误差才约减半。", "这是独立、概率近似不变时的估算。样本很少时尤其不稳定。一笔单拆成四次成交不能算四次独立判断。"],
    ["相关性", "两笔交易的风险可以直接相加吗？", "组合方差 = a² + b² + 2ρab", "若两笔损益的标准差都为 100 美元，相关系数为 0 时，合计标准差约 141 美元。完全正相关时为 200 美元。", "这里 a、b 是同一时间尺度下带仓位的损益标准差。标准差和最大亏损不同，还要算两笔同时止损的情形。"],
    ["复利", "先赚一成再亏一成，为什么钱变少了？", "期末权益 = 期初权益 ×（1 + 第一期收益率）×（1 + 第二期收益率）", "从 100 开始先涨 10% 到 110，再跌 10% 到 99。两期收益率简单平均为零，账户仍少了 1%。", "收益率按变化后的本金计算。若每次固定赚亏 10 美元，才是直接相加。"],
    ["量价加权", "两笔成交的均价为什么不在正中间？", "成交均价 = 各笔价格乘数量后求和 ÷ 总数量", "在 100 买 1 手、102 买 3 手，平均价为（100 + 306）÷ 4 = 101.5。直接平均两个价格会得到 101。", "自己的成交均价只用自己的成交。市场 VWAP 用选定时段的市场成交，起始时刻不同会改变结果。"],
    ["基差", "SPX 的一条线，搬到 ES 图上落在哪里？", "同一时刻期现差 = ES 价格 − SPX 指数", "假设 ES 为 6020、SPX 为 6005，差 15 点。一条 SPX 6000 的观察线按当下差值平移到 ES 约 6015。", "这是粗略换算。核对同一时刻、期货月份与指数更新时间，盘外指数停更时不要机械套用。"],
    ["最大逆向波动", "最后赚了钱，途中最多浮亏多少？", "多单逆向幅度 = 入场价 − 持仓中最低可平仓价，最小记 0", "假设 ES 多单进在 6000，最低可卖价 5997.5，随后 6004 平仓。中间最多逆向 2.5 点，一手约 125 美元，未计费。", "空单改看最高可买回价。只统计持仓期间，别把离场以后的低点混进来。"]
  ];
  const questions = [
    ["盈亏陷阱", "十笔交易赢九笔，每次赚 10 美元。唯一输的那笔亏 100 美元。先不计费用，你赚了多少？", "赚 90", "亏 10", "打平", "1", "九次盈利合计 90，抵不了一次 100 的损失。把平均盈利、平均亏损和胜率写在同一行。"],
    ["交易执行", "NQ 走了 4 跳，MNQ 走了 4 点，各一手方向都对。谁毛利更高？", "NQ", "一样多", "MNQ", "0", "NQ 四跳是一点，赚 20 美元。MNQ 四点赚 8 美元。先统一点和跳，再乘点值。"],
    ["概率直觉", "独立交易每次赢的概率都是 50%。刚刚连输了五笔，第六笔赢的概率是多少？", "更高", "更低", "仍是 50%", "2", "独立且概率不变是关键条件。市场不会欠你一次胜利。真实交易还要检查环境是否变了。"],
    ["交易执行", "一根一分钟线开在 100，最高 104、最低 97、收在 103。开盘买入，止盈 103，止损 98。哪个价先碰到？", "止盈", "光看这根线不知道", "止损", "1", "先涨后跌和先跌后涨都能画出这根线。需要更细的成交顺序，不确定时应报告不同假设下的结果。"],
    ["盈亏陷阱", "账户先涨 50%，再跌 50%。原来 100 美元，现在有多少？", "75 美元", "100 美元", "50 美元", "0", "先到 150，再从 150 扣一半。两次百分比的分母不同。"],
    ["概率直觉", "10 次大跌里警报抓住 9 次，另外误报 21 次。警报响了，按这组记录真的大跌的比例是多少？", "90%", "约 43%", "30%", "2", "警报共响 30 次，9 次是真的。90% 回答的是已经大跌时有多少次事前预警。"],
    ["交易执行", "你在买一排队，价格碰到买一后立即反弹。能把它记成一笔已成交的盈利吗？", "不能确定成交", "一定能", "碰到就成交一半", "0", "排在前面的挂单可能已经吃完所有卖量。触价和实际成交是两件事。"],
    ["复盘偏差", "回放时只看成功的扫低反弹，发现每次都出现大卖单。看见大卖单就买，能有多高胜率？", "100%", "缺了失败样本", "50%", "1", "你数的是成功反弹中有大卖单的比例。真正需要的是所有出现大卖单的时刻，有多少随后反弹。"],
    ["盈亏陷阱", "一手 ES 从 6000 买到 6002 卖出，成交价里已包含滑点。双边手续费合计 5 美元，另估滑点 12.5 美元。净赚多少？", "82.5 美元", "100 美元", "95 美元", "2", "两点毛赚 100，扣 5。实际成交价之间的损益已经包含滑点，再扣一次会重复计费。"],
    ["交易执行", "屏幕显示一个 60 手主动买单，另一数据源显示同价连续六笔各 10 手。哪边买得更多？", "前者", "显示总量一样", "后者", "1", "两边都显示 60 手。合并规则会改变大单筛选结果，不能仅靠笔数推断参与者人数。"],
    ["概率直觉", "接下来两笔各有一半概率亏损，彼此独立。已知至少一笔亏，两笔都亏的概率是多少？", "三分之一", "一半", "四分之一", "0", "赢赢被排除，只剩等可能的赢亏、亏赢、亏亏。若已知的是第一笔亏，答案才是一半。"],
    ["复盘偏差", "小王试了 100 组参数，只展示收益最高的一条。最有帮助的下一步是什么？", "把第一名参数再调细", "只看胜率", "锁定规则，换未见数据", "2", "筛选本身消耗了证据。把规则、成本和失败标准写下来，在没参与筛选的时段验证。"],
    ["盈亏陷阱", "计划风险 100 美元，亏了以后把止损放宽到 200，最终亏 150。按原计划应记几 R？", "−0.75R", "−1.5R", "−1R", "1", "分母是开仓前的 100。事后加大分母会掩盖突破预算的情况。"],
    ["交易执行", "主连图从旧月 70 切换到新月 72。你按 70 平旧月，再以 72 开新月。切换本身赚了几元价差？", "2", "−2", "0", "2", "两个价格属于不同月份，不能当作同一笔的买卖价。持仓收益分段算，移仓费用另记。"],
    ["概率直觉", "每笔独立、亏损概率一半。连续做三笔，至少出现一次两连亏的概率是多少？", "37.5%", "50%", "25%", "0", "八种等可能路径里，亏亏赢、赢亏亏、亏亏亏符合。最后一条同时覆盖两个窗口，只能算一次。"],
    ["复盘偏差", "期权墙比随机远处的价位更常被碰到，足以证明它有支撑作用吗？", "足够", "还要匹配距离并比较触碰后反应", "从不触碰才算支撑", "1", "离开盘近的线本来就更常被碰到。固定距离、判定时间和反弹幅度，再比较穿透与回弹。"],
    ["盈亏陷阱", "三笔分别赚 1R、赚 1R、亏 1R，金额合计一定赚钱吗？", "一定赚钱", "肯定打平", "取决于每笔 1R 的金额", "2", "若前两笔各冒 50 美元风险，第三笔冒 150 美元风险，合计反而亏 50。要同时看 R 和金额。"],
    ["交易执行", "在 100 买 1 手，在 102 买 3 手。全部按 101 平掉。忽略费用，结果如何？", "亏损", "打平", "盈利", "0", "均价是 101.5。第一手赚一点，另外三手各亏一点，合计亏两个单手点值。"],
    ["概率直觉", "系统每天都猜“不发生暴跌”，100 天猜对 98 天。它成功预警了几次暴跌？", "98 次", "0 次", "2 次", "1", "从未给过警报，所以没有抓到任何一次暴跌。稀有事件需要分别看漏报和误报。"],
    ["复盘偏差", "用全天最高最低筛出大波动日，再回测当天开盘的突破单。最明显的问题是什么？", "交易太少", "没有加均线", "用了开盘后才知道的信息", "2", "当天最终振幅要等收盘才完整。只能把它用于盘后分组，实盘筛选应使用当时可见的信息。"],
    ["盈亏陷阱", "假设盈利单毛赚 2R，亏损单毛亏 1R，每笔成本 0.2R。多少胜率刚好打平？", "40%", "约 33%", "50%", "0", "十笔赢四次得 8R，输六次亏 6R，剩下 2R 正好支付十笔成本。"],
    ["交易执行", "SPX 6000，ES 同时为 6016。按当前差值平移，SPX 上 5980 的观察线约在 ES 哪里？", "5964", "5996", "5980", "1", "差值为正 16，5980 加 16 得 5996。差值会变，指数停更时要小心。"],
    ["概率直觉", "两套指标都引用同一批成交，只是颜色和名字不同。同时亮灯意味着什么？", "两份独立证据", "胜率自动翻倍", "要先检查信息是否重复", "2", "两个高度相关的指标可能只是在重复一个事实。用第二个指标加入前后的样本外结果比较更有用。"],
    ["复盘偏差", "最赚钱的一单违反了自己的风险限额。复盘该怎么登记？", "盈利且违规", "盈利就算执行合格", "从样本删掉", "0", "盈亏和执行质量分开记录。删掉它会歪曲净值，把它当作合格又会掩盖风险。"]
  ];
  const el=id=>document.getElementById(id);
  const contracts = {
    MNQ:[0.25,0.5,'equities/nasdaq/micro-e-mini-nasdaq-100'],
    NQ:[0.25,5,'equities/nasdaq/e-mini-nasdaq-100'],
    MES:[0.25,1.25,'equities/sp/micro-e-mini-sandp-500'],
    ES:[0.25,12.5,'equities/sp/e-mini-sandp500'],
    MGC:[0.1,1,'metals/precious/e-micro-gold'],
    GC:[0.1,10,'metals/precious/gold']
  };
  const fmt=v=>v.toLocaleString('zh-CN',{maximumFractionDigits:3});
  const calcs=[
    {title:'止损与手数', fields:[['预算（美元）',100],['止损（跳）',20],['往返滑点（跳）',2],['每手往返费用（美元）',2]],
     run([budget,ticks,slip,fee],symbol) {
       const [tick,usd,path]=contracts[symbol];
       if (!Number.isInteger(ticks)||!ticks||!Number.isInteger(slip)) return;
       const risk=(ticks+slip)*usd+fee;
       const size=Math.floor(Math.round(budget*100)/Math.round(risk*100));
       return [`${size} 手`, `每手计划损失 $${fmt(risk)}，合计 $${fmt(size*risk)}`,
         `${symbol} 每跳 ${tick} 点，价值 $${usd}。止损 ${fmt(ticks*tick)} 点。每手按（${ticks} + ${slip}）× ${usd} + ${fee} 估算。${size?'仅按预算演算，未检查保证金。跳空可能扩大损失。':'当前预算不足一手，不要为了凑一手随意缩短止损。'}`,
         `https://www.cmegroup.com/markets/${path}/specs`];
     }},
    {title:'胜率与期望',fields:[['胜率（%）',45],['平均毛利（美元）',100],['平均毛亏（正数）',60],['每笔平均成本（美元）',4]],
     run([p,w,l,c]){
       if(p>100||!w||!l)return;
       const req=100*(l+c)/(w+l);
       return [`$${fmt((p*w-(100-p)*l)/100-c)} / 笔`,req>100?'即使全赢也无法打平':`打平胜率 ${fmt(req)}%`,`${p}% × ${w} − ${fmt(100-p)}% × ${l} − ${c}。假定每笔只有赢、亏两种结果，所有成本只扣一次。`];
     }},
    {title:'回撤与回本',fields:[['权益高点（美元）',10000],['当前权益（美元）',8000]],
     run([high,now]){
       if(!high||now>high)return;
       return [`回撤 ${fmt(100*(high-now)/high)}%`,now?`回本需要上涨 ${fmt(100*(high-now)/now)}%`:'本金归零，无法靠剩余本金回本',`相差 $${fmt(high-now)}。回撤用原高点作分母，回本涨幅用当前权益作分母。`];
     }},
    {title:'连亏概率',fields:[['单笔亏损概率（%）',50],['观察笔数（1 至 500）',50],['连续亏损笔数（1 至 50）',5]],
     run([pct,n,k]){
       if(pct>100||n<1||n>500||k<1||k>50||![n,k].every(Number.isInteger))return;
       const p=pct/100, dist=Array(k).fill(0);
       dist[0]=1;
       let hit=0;
       for(let i=0;i<n;i++) {
         const survive=dist.reduce((v,a)=>v+a,0);
         hit+=dist[k-1]*p;
         for(let j=k-1;j>0;j--)dist[j]=p*dist[j-1];
         dist[0]=survive*(1-p);
       }
       const pc=x=>x>0 && x<0.00001?'不足 0.001%':fmt(x*100)+'%';
       return [pc(Math.min(1,hit)),`${n} 笔里至少出现一次 ${k} 连亏`,`指定接下来 ${k} 笔全部亏损的概率为 ${pc(p**k)}。这里逐笔更新还没连亏到目标的概率，避免重叠区间重复计数。假定各笔独立且亏损概率不变。`];
     }}
  ];
  let calc=0;
  function setCalc(index) {
    calc=index;
    const c=calcs[index];
    el('mathTabs').innerHTML=calcs.map((v,i)=>`<button data-calc="${i}" aria-pressed="${i===calc}">${v.title}</button>`).join('');
    el('mathInputs').innerHTML=(calc===0?`<label>合约<select id="mathSymbol">${Object.keys(contracts).map(v=>`<option>${v}</option>`).join('')}</select></label>`:'')+
      c.fields.map(([label,v],i)=>`<label>${label}<input id="math${i}" type="number" inputmode="decimal" min="0" step="0.01" max="100000000" required value="${v}"></label>`).join('');
    compute();
  }
  function compute(){
    const c=calcs[calc], inputs=c.fields.map((_,i)=>el('math'+i));
    const ans=inputs.every(v=>v.validity.valid) && c.run(inputs.map(v=>v.valueAsNumber),el('mathSymbol')?.value);
    el('mathAnswer').innerHTML=ans?`<strong>${ans[0]}</strong><b>${ans[1]}</b><p>${ans[2]}</p>${ans[3]?`<a href="${ans[3]}" target="_blank" rel="noopener noreferrer">核对 CME 单边合约规格 ↗</a>`:''}`:
      ['请输入非负金额，止损至少 1 跳，跳数用整数。','胜率应在 0 到 100 之间，平均毛利和毛亏应为正数。','高点必须为正，当前权益应在零和高点之间。','概率在 0 到 100 之间，笔数按标注范围填整数。'][calc];
  }
  function initMath(){
    const panel=el('view-study-math');
    panel.innerHTML=`<section class="glass-card lab-box"><div class="lab-head"><h3>交易计算器</h3><button id="calcReset">恢复示例</button></div>
    <div class="lab-tabs" id="mathTabs"></div><div class="calc-body"><div id="mathInputs"></div><div id="mathAnswer" aria-live="polite"></div></div></section>
    <section class="glass-card lab-box"><div class="lab-head"><h3>从一跳到一笔交易</h3><button onclick="switchStudyView('quiz')">去做题 →</button></div>
    <p>点开一道问题，先算例子，再对照自己的交易记录。金额均为教学假设。</p>
    ${lessons.map(([tag,q,formula,example,note],i)=>`<details class="lab-lesson" ${i===0?'open':''}><summary><span>${String(i+1).padStart(2,'0')} · ${tag}</span>${q}</summary>
    <div class="lab-formula">${formula}</div><p>${example}</p><p>${note}</p></details>`).join('')}</section>`;
    el('mathTabs').onclick=e=>{if (e.target.dataset.calc!==undefined)setCalc(+e.target.dataset.calc)};
    el('mathInputs').oninput=compute;
    el('calcReset').onclick=()=>setCalc(calc);
    setCalc(0);
  }
  const storage='tradelog_quiz_v1';
  let choices={}, filter='全部', index=0;
  try {
    const saved=JSON.parse(localStorage.getItem(storage));
    questions.forEach((_,i)=>{if([0,1,2].includes(saved?.[i]))choices[i]=saved[i]});
  } catch {}
  const done=i=>choices[i]!==undefined;
  const correct=i=>choices[i]===+questions[i][5];
  function quizData(){
    return questions.map((_,i)=>i).filter(i=>filter==='全部'||filter===questions[i][0]||
      (filter==='错题' && done(i) && !correct(i)));
  }
  function drawQuiz(){
    const ids=quizData(), total=Object.keys(choices).length, right=questions.filter((_,i)=>correct(i)).length;
    if(!ids.includes(index))index=ids[0];
    const i=index, q=questions[i], answered=done(i), labels=['A','B','C'];
    el('view-study-quiz').innerHTML=`<section class="glass-card lab-box">
      <div class="lab-head"><h3>先选答案，再看拆解</h3><b>已答 ${total} / ${questions.length}　答对 ${right}</b></div>
      <progress value="${total}" max="${questions.length}"></progress>
      <div class="lab-tabs">${['全部',...new Set(questions.map(x=>x[0])),'错题'].map(t=>`<button data-filter="${t}" aria-pressed="${t===filter}">${t}${t==='错题'?' '+(total-right):''}</button>`).join('')}</div>
      ${q?`<div class="lab-question"><small>第 ${i+1} 题　·　${q[0]}</small>
        <h4>${q[1]}</h4>${q.slice(2,5).map((s,j)=>`<button data-select="${j}" ${answered?'disabled':''} class="${answered && j===+q[5]?'right':choices[i]===j?'wrong':''}">${labels[j]}　${s}${choices[i]===j?'　· 你的选择':''}</button>`).join('')}
        <div role="status">${answered?`<div class="lab-formula"><b>${correct(i)?'答对了':'再想一步'}　·　答案 ${labels[+q[5]]}</b><p>${q[6]}</p></div>`:''}</div></div>
        <div class="lab-head"><button data-step="-1" ${ids.length<2?'disabled':''}>← 上一题</button>
        ${answered?'<button data-retry>重做本题</button>':''}
        <button data-step="1" ${ids.length<2?'disabled':''}>下一题 →</button></div>`
        :'<p>目前没有错题。选择「全部」继续练习。</p>'}
      </section><section class="glass-card lab-box"><div class="lab-head"><h3>选题</h3><button onclick="switchStudyView('math')">复习交易数学 →</button></div>
      <div class="lab-tabs quiz-grid">${ids.map(j=>`<button data-index="${j}" class="${correct(j)?'right':done(j)?'wrong':''}" aria-current="${j===i}">${j+1}${correct(j)?' ✓':done(j)?' ×':''}</button>`).join('')}</div>
      <p id="quizSave">练习进度只保存在当前浏览器。</p></section>`;
  }
  function initQuiz(){
    index=questions.findIndex((_,i)=>!done(i));
    drawQuiz();
    el('view-study-quiz').onclick=e=>{
      const b=e.target.closest('button');
      if(!b)return;
      const data=b.dataset,ids=quizData();
      if('filter'in data){filter=data.filter;index=quizData().find(i=>!done(i))??quizData()[0]}
      else if('index'in data)index=+data.index;
      else if('step'in data)index=ids[(ids.indexOf(index)+ +data.step+ids.length)%ids.length];
      else if('select'in data && !done(index))choices[index]=+data.select;
      else if('retry'in data){delete choices[index];if(filter==='错题')filter='全部'}
      else return;
      drawQuiz();
      try{localStorage.setItem(storage,JSON.stringify(choices))} catch{el('quizSave').textContent='浏览器未能保存进度，本次仍可练习。'}
      if('index'in data || 'step'in data)el('view-study-quiz').scrollIntoView({block:'start'});
    };
  }
  const topicGroups={
    '期货研究':['期货研究'],
    '期权与 GEX':['期权','GEX','0DTE','Gamma','隐含波动率'],
    '订单流与盘口':['盘口','订单流','限价单','滑点','价格冲击','做市','高频'],
    '宏观与美联储':['宏观','美联储','通胀','议息','央行','国债','利率','外汇'],
    '黄金与大宗商品':['黄金','原油','GC','CL','商品','农产品','铜','天然气','期限结构','跨期'],
    '市场结构与形态':['股指','趋势','动量','CTA','开盘','缺口','突破','均值回归','微观结构'],
    '回测与机器学习':['回测','机器学习','深度学习','过拟合','强化学习','模型'],
    '风控与波动率':['风控','波动率','对冲','仓位','保证金','尾部风险','回撤'],
    '交易心理与行为':['交易心理','行为金融','情绪','散户'],
    'ES / NQ':['ES','NQ','MNQ','SPX','VIX'],
    '关联研究':['关联研究']
  };
  function isSyncedPaper(n){
    return Boolean(n && (n.collection || n.autoSynced || /^paper-/.test(n.id || '') || (n.tags || []).includes('期货论文')));
  }
  function renderDirectory(){
    const panel=el('paperDirectory');
    const allPapers=studyNotes.filter(isSyncedPaper);
    panel.hidden=!allPapers.length;
    if(!allPapers.length)return;
    const yearEl=el('paperYear'), monthEl=el('paperMonth'), topicEl=el('paperTopic');
    const prevYear=yearEl?yearEl.value:'';
    const prevMonth=monthEl?monthEl.value:'';
    const years=[...new Set(allPapers.map(n=>(n.date||'').slice(0,4)).filter(y=>/^\d{4}$/.test(y)))].sort().reverse();
    if(yearEl){
      const yHtml='<option value="">全部年份 ('+years.join('/')+')</option>'+years.map(y=>`<option value="${y}">${y} 年</option>`).join('');
      if(yearEl.dataset.sig!==years.join(',')){
        yearEl.innerHTML=yHtml;
        yearEl.dataset.sig=years.join(',');
        if(years.includes(prevYear))yearEl.value=prevYear;
      }
    }
    const selYear=yearEl?yearEl.value:'';
    const months=[...new Set(allPapers.map(n=>(n.date||'').slice(0,7)).filter(m=>/^\d{4}-\d{2}$/.test(m)&&(!selYear||m.startsWith(selYear))))].sort().reverse();
    if(monthEl){
      const mSig=selYear+'|'+months.join(',');
      if(monthEl.dataset.sig!==mSig){
        monthEl.innerHTML='<option value="">全部月份</option>'+months.map(m=>`<option value="${m}">${m}</option>`).join('');
        monthEl.dataset.sig=mSig;
        if(months.includes(prevMonth))monthEl.value=prevMonth;
      }
    }
    const papers=getFilteredStudyNotes(true).filter(isSyncedPaper);
    const topic=topicEl?topicEl.value:'';
    const m=monthEl?monthEl.value:'';
    const list=papers.filter(n=>(!selYear||(n.date||'').startsWith(selYear))&&(!m||(n.date||'').startsWith(m))&&(!topic||topicGroups[topic].some(t=>(n.tags||[]).some(tag=>tag.includes(t))||(n.title||'').includes(t))));
    el('paperStats').textContent=`${list.length} 篇`;
    el('paperLinks').innerHTML=list.map(n=>`<button data-id="${escapeHtml(n.id)}"><time>${escapeHtml(n.date)}</time><span>${escapeHtml(n.title)}</span></button>`).join('')||'<p>没有匹配的论文，请检查学习筛选或切换年份/月份。</p>';
  }
  function openPaper(id, opts = {}){
    const n=studyNotes.find(n=>n.id===id);
    if(!n)return;
    el('studySearchInput').value='';
    el('studyFilterStatus').value='ALL';
    el('studyFilterCategory').value='ALL';
    el('studyFilterDate').value='';
    switchStudyView('calendar', { pushHistory: !!opts.pushHistory });
    const [y,m]=n.date.split('-').map(Number);
    studyCalDate=new Date(y,m-1,1);
    selectStudyDate(n.date,false);
    const card=[...el('studySelectedDateNotesList').children].find(t=>t.dataset.note===id);
    card?.scrollIntoView({block:'center'});
  }
  function init(){
    initMath();
    initQuiz();
    el('paperTopic').innerHTML='<option value="">全部主题</option>'+Object.keys(topicGroups).map(t=>`<option>${t}</option>`).join('');
    if(el('paperYear'))el('paperYear').onchange=renderDirectory;
    el('paperMonth').onchange=el('paperTopic').onchange=renderDirectory;
    el('paperLinks').onclick=e=>{
      const btn=e.target.closest('button');
      if(btn){el('paperDirectory').open=false;openPaper(btn.dataset.id)}
    };
  }
  function route(){
    const hash=location.hash.slice(1);
    if(!['quiz','math','champions','papers','notes','arsenal','factors','bookshelf','backtests','thoughts','announcements'].includes(hash))return;
    if(hash==='arsenal' && typeof Playbook==='undefined')return;
    if(hash==='factors' && typeof Factors==='undefined')return;
    if(hash==='bookshelf' && typeof Bookshelf==='undefined')return;
    if(['backtests','thoughts'].includes(hash) && typeof FileLibrary==='undefined')return;
    if(hash==='announcements' && typeof DailyAnnouncements==='undefined')return;
    const nextView=hash==='papers'?'calendar':hash;
    if(nextView==='champions' && typeof prepareChampionRestore==='function')prepareChampionRestore(true);
    activeStudyView=nextView;
    enterSection('study');
    if(hash==='papers' && typeof hasChampionReturnContext==='function' ? !hasChampionReturnContext() : hash==='papers')el('paperDirectory').open=true;
  }
  return {init,renderDirectory,route,openPaper,contract:symbol=>contracts[symbol],lessonCount:lessons.length,questionCount:questions.length};
})();
