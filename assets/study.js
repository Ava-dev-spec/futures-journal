const StudyLab = (() => {
  // 4 大模块 × 36 节交易核心数学必修课（每项：[模块, 标签, 核心问题, 公式, 实例, 实盘避坑]）
  const lessons = [
    // === 模块 1：基础与执行数学 (11 节) ===
    ["基础与执行", "点值和跳值", "一跳值多少钱？", "每跳金额 = 最小跳动 × 每点价值", "NQ 一跳是 0.25 点，每点 20 美元，所以一跳 5 美元。两手反向走 8 跳，毛亏损是 2 × 8 × 5 = 80 美元。", "先问图上说的是点还是跳，再看交易的是 NQ 还是 MNQ。两者都走 1 点，一手金额相差十倍。"],
    ["基础与执行", "名义杠杆", "保证金只扣 2000 美元，我的真实暴露也是 2000 吗？", "名义价值 = 合约点位 × 每点价值；真实杠杆 = 持仓总名义价值 ÷ 账户权益", "NQ 在 21,000 点、每点 20 美元，1 手名义价值高达 420,000 美元。20,000 美元账户开 1 手 NQ，哪怕日内保证金只要 2,000，真实杠杆已达 21 倍。", "爆仓从来不是因为保证金比例，而是因为真实名义杠杆过高。先算名义价值，再看账户能承受几个百分点的反向波动。"],
    ["基础与执行", "仓位手数", "止损距离翻倍，手数怎么变？", "预算内手数 = 向下取整（单笔预算 ÷ 每手计划损失）", "一手计划损失 52 美元，预算 100 美元，只容纳 1 手。若止损加宽使一手损失超过 100，结果就是 0 手。", "还要另外核对保证金、同向仓位和跳空风险。止损成交价可能偏离计划。"],
    ["基础与执行", "交易成本", "赢了两跳，为什么结算后还是亏？", "净收益 = 成交价差损益 − 各项费用", "一手 MNQ 赚两跳是 1 美元。假设买卖两侧费用合计 1.50 美元，净亏 0.50 美元。", "使用成交价时，滑点已体现在价格里。只有从理论价估算时才另减滑点。"],
    ["基础与执行", "盘口冲击", "大单一次性市价扫进场，为什么越追越贵？", "经验冲击成本（平方根律）≈ Y × σ × √(Q ÷ V)", "在波动率 σ 相同的时段里，下单量 Q 放大到原来的 4 倍，相对于市场成交量 V 的预期价格冲击大约放大到 2 倍，快速突破或清淡时段滑点更陡峭。", "别把小手数零滑点的回测直接放大 10 倍套在大仓位上；盘口深度变薄时优先拆单或改用限价保护。"],
    ["基础与执行", "量价加权", "两笔成交的均价为什么不在正中间？", "成交均价 = 各笔价格乘数量后求和 ÷ 总数量", "在 100 买 1 手、102 买 3 手，平均价为（100 + 306）÷ 4 = 101.5。直接平均两个价格会得到 101。", "自己的成交均价只用自己的成交。市场 VWAP 用选定时段的市场成交，起始时刻不同会改变结果。"],
    ["基础与执行", "期现基差", "SPX 的一条线，搬到 ES 图上落在哪里？", "同一时刻期现差 = ES 价格 − SPX 指数", "假设 ES 为 6020、SPX 为 6005，差 15 点。一条 SPX 6000 的观察线按当下差值平移到 ES 约 6015。", "这是粗略换算。核对同一时刻、期货月份与指数更新时间，盘外指数停更时不要机械套用。"],
    ["基础与执行", "展期与期限结构", "商品期货长期拿多单，为什么现货没跌账户却在流血？", "年化展期收益 ≈（近月价 − 远月价）÷ 近月价 ×（365 ÷ 月差天数）", "若原油近月 70 美元、次月 71.4 美元（升水 Contango），每次换月都要低卖高买，光展期一年就能磨掉逾 20%；反之贴水（Backwardation）对多头天然有利。", "做商品或 VIX 期货波段时，务必先看期限结构曲线是升水还是贴水，不能只盯着连续合约画线。"],
    ["基础与执行", "最大逆向波动", "最后赚了钱，途中最多浮亏多少？", "多单 MAE = 入场价 − 持仓中最低可平仓价（最小记 0）", "假设 ES 多单进在 6000，最低可卖价 5997.5，随后 6004 平仓。中间最多逆向 2.5 点，一手约 125 美元，未计费。", "空单改看最高可买回价。把所有盈利单的 MAE 画出分布，就能发现止损究竟设得太紧还是太松。"],
    ["基础与执行", "最大有利偏移", "总觉得自己卖飞了，怎么量化止盈效率？", "多单 MFE = 持仓中最高可平仓价 − 入场价；止盈捕获率 = 实得点数 ÷ MFE", "一笔 NQ 多单持仓中最高浮盈 40 点（MFE = 40），最终回落到 +16 点离场，捕获率为 40%。连续记录 30 笔后若捕获率长期偏低，说明出场规则滞后。", "不要追求 100% 卖在最高点，但捕获率过低（如低于 30%）或过早止盈导致 MFE 远大于实得，都需要分批止盈或跟踪止损校准。"],
    ["基础与执行", "时间加权收益", "账户中途不断出入金，收益率该怎么算才不骗自己？", "时间加权收益率 TWR = ∏(1 + 各子区间收益率) − 1", "1 万本金先亏 20% 到 8 千，再入金 9.2 万变 10 万，随后赚 10% 到 11 万。表面赚 1 万，但策略真实时间加权收益是 0.8 × 1.1 − 1 = −12%。", "评估策略好坏必须剔除出入金干扰（用净值法 / TWR），否则盈利后加金一亏就变成账面大亏、亏损后补金又掩盖了真实回撤。"],

    // === 模块 2：期权希腊字母与 GEX 实盘数学 (10 节) ===
    ["期权与希腊字母", "Delta (Δ)", "标的涨 1 点，期权涨多少钱？它和胜率有什么关系？", "Δ = ∂V ÷ ∂S（看涨 0 到 +1，看跌 −1 到 0）；等效期货手数 = 合约张数 × 乘数 × Δ", "某 SPX 看涨期权 Δ = +0.50，标普涨 10 点，期权理论约涨 5 点。10 张 Δ = 0.50 的 SPX 期权（乘数 100）等效于 500 份 SPX，约等于 10 手 ES 期货方向暴露。", "平值期权 Δ 约 ±0.50；|Δ| 粗略近似到期时处于实值的风险中性概率，但不是真实历史胜率，深度虚值廉价期权买得多一样容易归零。"],
    ["期权与希腊字母", "Gamma (Γ)", "为什么 Delta 会自己变大变小？0DTE 为何最致命？", "Γ = ∂Δ ÷ ∂S = ∂²V ÷ ∂S²；新 Delta ≈ 旧 Delta + Γ × ΔS", "若当前 Δ = 0.50、Γ = 0.04，标的涨 5 点后，新 Δ 会迅速跃升到约 0.70。临近到期（尤其是 0DTE 午后）平值期权 Γ 呈 1/√T 剧烈爆炸，价格微动几点 Delta 就从 0.2 飙到 0.8。", "买方享正 Gamma（越涨赚越快、越跌亏越慢，凸性优势），卖方担负 Gamma（反向时亏损加速放大）。卖 0DTE 裸期权最容易在尾盘几分钟内被 Gamma 击穿。"],
    ["期权与希腊字母", "Theta (Θ)", "买期权什么都没发生，为什么每天都在掉价？", "Θ = ∂V ÷ ∂t（买方通常为负，卖方为正）；平值期权时间价值 ∝ √T", "一张剩余 36 天、时间价值 60 美元的平值期权，过完前 27 天（剩 9 天）才掉一半到 30 美元，而最后 9 天就会把剩下 30 美元全部烧光。", "时间衰减不是匀速直线，而是越临近到期衰减越陡峭。买期权做方向如果预期行情迟迟不启动，时间本身就是最狠的止损触发器。"],
    ["期权与希腊字母", "Vega (ν)", "方向看对了，为什么买期权反而亏钱？（IV Crush）", "ν = ∂V ÷ ∂σ（每 1 个百分点隐含波动率变动对应的期权价格变化）", "某看涨期权 Δ = 0.50、ν = 0.80。财报或议息后标的涨了 4 点（Delta 贡献 +2.0），但隐含波动率从 30% 骤降到 22%（Vega 贡献 −8 × 0.80 = −6.4），净亏 4.4 点！", "重大事件前夕买单腿期权，你同时买了高溢价波动率。想规避 IV Crush，可改用垂直价差（买近卖远抵消部分 Vega）或等事件落地后再顺势切入。"],
    ["期权与希腊字母", "Gamma-Theta 权衡", "期权买方和卖方，本质上在赌哪两个数字的大小？", "Delta 中性下的短时 PnL ≈ ½ × Γ × (ΔS)² + Θ × Δt", "Gamma 赚钱靠标的走得够远（(ΔS)² 够大），Theta 扣钱靠时间流逝。数学上两者打平的临界点，正好是「实际实现波动率 RV = 隐含波动率 IV」。", "没有免费的午餐：高正 Gamma 必然伴随高负 Theta 租金。买方只有在真实波动大于期权已定价的隐含波动时才占便宜，盘整市里卖方天然收租。"],
    ["期权与希腊字母", "Vanna (二阶)", "为什么 VIX 缓跌时，股指经常出现“怎么跌不下去”的慢牛挤压？", "Vanna = ∂Δ ÷ ∂σ = ∂ν ÷ ∂S（隐含波动率变化如何推动 Delta 变化）", "当市场处于正 Vanna 结构、且下跌恐慌消退导致 IV 走低时，虚值看跌期权的 Delta 绝对值迅速缩小，卖方/做市商原先用来对冲的空头期货变成过度对冲，被迫持续买回期货平仓，反而助推指数稳步走高。", "观察 ES/NQ 时别只看价格：若盘中指数横盘甚至微涨的同时 VIX 明显回落，往往伴随 Vanna 买盘托底，逆势摸顶极易被温水煮青蛙。"],
    ["期权与希腊字母", "Charm (二阶)", "大盘风平浪静，为什么临近收盘却突然走出单边对冲盘？", "Charm = −∂Δ ÷ ∂t（仅随时间流逝，期权 Delta 自动发生的变化）", "临近 0DTE 尾盘，虚值期权随时间流逝 Δ 加速趋向 0，实值期权 Δ 加速趋向 ±1。即便现货一动不动，做市商为维持 Delta 中性，也会在最后 1–2 小时按 Charm 方向机械性买卖 ES 期货。", "尾盘（美东 14:30–16:00）尤其在月度/季度期权到期日，盘口突然出现的持续单边推力常来自 Charm 流，盲目抄底摸顶胜率极低。"],
    ["期权与希腊字母", "GEX 与 Zero Gamma", "正 Gamma 和负 Gamma 环境下，盘面性格为什么完全相反？", "净 GEX = ∑(看涨未平仓 × Γ − 看跌未平仓 × Γ) × 100 × S² × 0.01", "在 Zero Gamma（Gamma Flip）上方（正 GEX），做市商处于长 Gamma，被迫“涨时卖期货、跌时买期货”，天然充当减震器，盘面偏收敛反转；跌破 Zero Gamma（负 GEX）后做市商变短 Gamma，被迫“跌时追卖、涨时追买”，行情极易放大成单边加速。", "盘前先定政权：正 Gamma 环境重区间边界与假突破回归，负 Gamma 环境重顺势突破与加宽止损，同一套手法跨政权照搬最容易挨打。"],
    ["期权与希腊字母", "期权墙与 Pinning", "到期日价格为什么总在最大未平仓行权价附近“粘住”？", "Call Wall = 最大看涨净 GEX 行权价（阻力）；Put Wall = 最大看跌净 GEX 行权价（支撑）", "大量 0DTE 或月度期权堆积在整数行权价（如 SPX 6000）时，价格高于 6000 会引发做市商卖出期货对冲，低于 6000 会引发买回期货，双向拉扯把收盘价“钉（Pin）”在墙附近。", "期权墙是流动性与对冲密集区，不是绝对钢筋水泥墙。一旦放量有效穿透墙位，原先的减震对冲会瞬间反转为加速止损盘（突破后反而走得极远）。"],
    ["期权与希腊字母", "16 法则与预期波幅", "看到 VIX = 16，如何一秒心算出今天大盘大概会走多少点？", "日 1σ 预期波幅 ≈ 年化 IV ÷ √252 ≈ IV ÷ 16；T 日波幅 ≈ S × IV × √(T ÷ 252)", "VIX = 16 意味着市场定价标普日均 1σ 波幅约 16% ÷ 16 = 1%。若 ES 在 6000 点，1σ 日内预期波幅约 ±60 点；若 VIX 飙到 32，日波幅立刻翻倍到 ±120 点。", "用 16 法则做盘前标尺：当 ES 日内已经走完 1σ 预期波幅且临近 Put/Call Wall 时，再追单盈亏比会显著恶化；高 VIX 日必须同比例缩小手数。"],

    // === 模块 3：资金管理与风险数学 (8 节) ===
    ["资金与风险", "R 倍数", "不同手数的交易怎样公平比较执行质量？", "本笔 R 倍数 = 最终净盈亏 ÷ 入场前计划风险金额（1R）", "一笔冒 50 美元风险赚 75，是 +1.5R。另一笔冒 200 风险赚 100，是 +0.5R。后者赚的钱多，前者每单位风险的效率是后者的三倍。", "分母在下单前锁定。中途私自放宽止损后，分母仍须按原计划 1R 记账，才能真实暴露超支违规。"],
    ["资金与风险", "回撤与回本", "跌掉两成，涨两成能回本吗？", "从低点回本所需涨幅 = 回撤比例 ÷（1 − 回撤比例）", "账户从 100 降到 80（亏 20%），回本需涨 25%；若腰斩亏 50%，回本要翻倍（+100%）；亏 80% 则需暴涨 400% 才能回到原点。", "回撤越大，回本难度呈非线性陡增。守住最大回撤红线（如不超过 10%–15%），比多抓一次翻倍机会重要得多。"],
    ["资金与风险", "复利与波动拖累", "先赚 20% 再亏 20%，为什么本金反而缩水了？", "近似几何复合收益 g ≈ 算术均值 μ − ½ × σ²（Variance Drain）", "100 元先涨 20% 到 120，再跌 20% 只剩 96（−4%）。即便两期算术平均收益率为 0%，高波动 σ² 本身就会持续抽干复利增长率。", "降低净值波动不只是为了心态舒服，更是硬数学：在相同平均收益下，把波动率减半，能直接换来更高的长期几何复利速度。"],
    ["资金与风险", "凯利公式", "一套正期望策略，单笔最多敢押多少仓位？", "满凯利比例 f* = p − (1 − p) ÷ b（p = 胜率，b = 平均盈亏比）", "胜率 50%、平均盈亏比 2:1 的策略，f* = 0.5 − 0.5 ÷ 2 = 25%。但满凯利对应极其惨烈的途中回撤，且一旦高估胜率超过 2f*，长期复合收益直接转负。", "实盘中因为真实胜率与盈亏比存在估计误差，职业交易员和 CTA 通常只用 1/4 凯利至半凯利（或固定 0.5%–2% 风险上限），宁可少赚绝不过度下注。"],
    ["资金与风险", "破产风险", "同一套赚钱系统，把单笔风险从 1% 提到 5% 会怎样？", "对称赔率下破产概率近似 R ≈ ((1 − Edge) ÷ (1 + Edge))^U（U = 总本金 ÷ 单笔风险）", "即便策略有 55% 胜率、1:1 盈亏比（Edge = 10%），把总资金分成 100 份（单笔 1% 风险）破产概率不到 0.0001%；但分成 10 份（单笔 10% 风险），破产风险飙升到 13% 以上！", "好策略配重仓照样会爆仓。资金份额 U（能连续承受多少个 1R 亏损）是决定你能否活到正期望兑现的生命线。"],
    ["资金与风险", "波动率目标定仓", "为什么专业 CTA 市场越剧烈，持仓手数反而越小？", "目标手数 = (账户权益 × 目标年化波动率) ÷ (单手名义价值 × 品种年化波动率)", "账户 10 万美元、目标波动 15%（年化风险预算 1.5 万）。当原油波动率从 25% 翻倍到 50% 时，按公式手数必须立刻减半，使组合每日美元波动保持恒定。", "手工交易员最容易犯的错是“固定开 1 手到底”——平静期赚不到钱，高波危机日一笔扫损就把三个月利润全吐回去。用 20 日 ATR 反向缩放手数是极简替代版。"],
    ["资金与风险", "相关性与组合风险", "同时做多 ES 和 NQ，风险算分散了吗？", "两资产组合方差 = a² + b² + 2ρab（ρ 为相关系数）", "若两笔仓位波动各为 100 美元，完全不相关（ρ = 0）合计波动约 141 美元；而 ES 与 NQ 日内相关性常高达 0.90+，合计波动接近 195 美元，几乎等同于单品种加倍重仓。", "更危险的是危机相关性趋向 1：平时分散的品种在暴跌日往往同步砸盘，开多品种时必须核算“同向同时打止损”的极限总亏损。"],
    ["资金与风险", "肥尾与极端风险", "为什么正态分布说“万年一遇”的暴跌，市场几年就来一次？", "超额峰度 > 0（尖峰肥尾）；极端事件尾部概率远高于正态 e^(−z²/2)", "按正态分布，5 倍标准差日跌幅理论上几千年难遇一次；但 1987 股灾、2020 原油负油价与熔断、2024 日元套息平仓证明，金融市场收益率服从肥尾分布，极值损失主导了长期生死。", "不要用“正常波动下的 2 倍止损”来假设最大亏损。永远用期权保护、硬止损上限与合理杠杆，为 5σ 黑天鹅留出逃生门。"],

    // === 模块 4：概率统计与绩效评估 (7 节) ===
    ["概率与绩效", "数学期望值", "胜率高达七成，为什么账户年底还是亏钱？", "每笔期望 E = 胜率 × 平均毛利 − 败率 × 平均毛亏 − 平均成本", "十笔中七笔赚 40，三笔亏 100，每笔费用 3。合计 280 − 300 − 30 = −50，平均每笔 −5 美元。高胜率一旦配上“小赚大亏”，期望值立刻转负。", "平手单也必须计入总笔数。评价一套系统永远把胜率、盈亏比、成本三者放同一行算期望值，单独谈胜率毫无意义。"],
    ["概率与绩效", "打平胜率", "止盈是止损的两倍，至少要赢几次才不亏？", "打平胜率 =（平均毛亏 + 平均成本）÷（平均毛利 + 平均毛亏）", "每赢一笔毛赚 100，每输一笔毛亏 50，每笔成本 4。理论 2:1 看似 33.3% 打平，计入成本后实际需要 54 ÷ 150 = 36% 才能不亏。", "移动止盈或提前保本会同时改变平均盈利和实际命中率，改完出场规则必须重新统计真实打平线。"],
    ["概率与绩效", "连败概率", "连亏五笔，就说明这套方法已经失效了吗？", "连续 n 笔全亏概率 = (1 − 胜率)ⁿ；大样本内出现连败的概率远大于单次", "即便单笔胜率高达 50%，在连续 100 笔独立交易里，至少遭遇一次 5 连亏的概率超过 81%！连亏 6–7 笔也完全属于正常随机分布。", "别一遇 5 连亏就情绪崩溃换系统。事先用上方「连亏概率」计算器算清正常连败上限，只有在跌破统计边界或市场结构巨变时才停机检查。"],
    ["概率与绩效", "贝叶斯与条件概率", "一个 80% 捕获率的大跌预警信号，真的有 80% 准确吗？", "P(真大跌 | 预警) = 真预警次数 ÷（真预警次数 + 误报次数）", "100 天里只有 10 天真大跌，指标抓住了 8 天（80% 捕获率），但平时误报 18 次。听到预警后真的大跌的概率只有 8 ÷ 26 ≈ 31%！", "稀有事件（如抓大顶、抓熔断）极易陷入“基率谬误”。复盘任何信号，必须把「真触发」「假触发」「漏报」填满四格表，不能只截成功的图。"],
    ["概率与绩效", "样本误差", "连做 10 笔赢了 7 笔，能把真实胜率定成 70% 吗？", "胜率标准误 SE = √[p(1 − p) ÷ N]（95% 置信区间约 ±1.96 × SE）", "10 笔赢 7 笔（70%），标准误高达 14.5 个百分点，真实胜率落在 42% 到 98% 之间，几乎说明不了任何问题；样本扩大到 400 笔，标准误才缩小到约 2.3%。", "样本翻四倍，误差才减半。至少积累 50–100 笔独立同规则样本再下结论；同一波行情拆成 4 笔加仓不能算 4 个独立样本。"],
    ["概率与绩效", "夏普、索提诺与卡玛", "评价一条资金曲线，夏普、索提诺、卡玛分别在看什么？", "Sharpe = 超额收益 ÷ 总波动；Sortino = 超额收益 ÷ 下行波动；Calmar = 年化收益 ÷ 最大回撤", "趋势策略常有“向上暴冲”带来的高正波动，夏普比率反而会误伤它；索提诺只惩罚亏损侧波动；卡玛比率直接用年化收益除以最大回撤，最贴近交易员真实痛感。", "不要只看单一夏普值（高频短线回测很容易刷出高夏普但容量极小）。把年化、最大回撤、卡玛比率和盈利因子（总毛利 ÷ 总毛亏）并排对照。"],
    ["概率与绩效", "多重检验偏差", "回测 100 组均线参数挑出最好的一条，为什么实盘立刻失效？", "全无效前提下至少出现 1 组伪显著的概率 = 1 − (1 − α)^M", "哪怕所有策略都是纯随机抛硬币（α = 5% 误报率），只要试 50 组参数，撞出一条“统计显著”漂亮曲线的概率高达 92.3%！这就是数据窥探与过拟合。", "多试一次参数就在消耗一次统计信用。只保留逻辑极简、参数邻域稳定（参数微调收益不崩塌）的策略，并用从未碰过的样本外数据和实盘小仓检验。"]
  ];

  // 36 道交易脑筋急转弯（原有 24 题 + 新增 12 道期权希腊字母与资金风险硬核实战题）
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
    ["复盘偏差", "最赚钱的一单违反了自己的风险限额。复盘该怎么登记？", "盈利且违规", "盈利就算执行合格", "从样本删掉", "0", "盈亏和执行质量分开记录。删掉它会歪曲净值，把它当作合格又会掩盖风险。"],
    // === 新增 12 题：期权希腊字母与资金风险 ===
    ["期权希腊字母", "你在议息前买入平值看涨期权（Δ = 0.50，ν = 0.70）。议息后指数涨了 4 点，但隐含波动率骤降 6 个百分点，仅看 Delta 与 Vega，期权理论盈亏约是多少？", "赚 2.0 点", "亏 2.2 点", "赚 6.2 点", "1", "Delta 贡献 +0.50 × 4 = +2.0 点，Vega 贡献 −0.70 × 6 = −4.2 点，合计约 −2.2 点。这就是经典的猜对方向却栽在 IV Crush 上。"],
    ["期权希腊字母", "同样是平值期权，剩余 30 天到期与剩余 2 小时到期（0DTE），哪一张的 Gamma 对标的价格变动最敏感？", "剩余 30 天", "两者一样", "剩余 2 小时的 0DTE", "2", "平值期权 Gamma 近似与 1/√T 成正比，越临近到期越尖锐。0DTE 午后价格轻晃几点，Delta 就可能剧烈翻转。"],
    ["期权希腊字母", "当 SPX 处于明显的正 Gamma（Positive GEX）区间时，做市商为保持 Delta 中性，在指数上涨和下跌时通常会怎么做？", "涨时卖期货、跌时买期货（压低波动）", "涨时追买、跌时追卖（放大波动）", "完全不做期货对冲", "0", "做市商长 Gamma 意味着上涨时多头 Delta 自动增加，需卖出期货对冲；下跌时反向买回，客观上起到减震器作用。"],
    ["期权希腊字母", "VIX 指数当前为 24，按“16 法则”心算，市场给标普 500 定价的日均 1σ 预期波幅大约是多少？", "约 2.4%", "约 1.5%", "约 0.5%", "1", "24% ÷ √252 ≈ 24% ÷ 16 = 1.5%。如果标普在 6000 点，对应的日内 1σ 预期波幅大约是 ±90 点。"],
    ["期权希腊字母", "在 Delta 中性组合里，你做多 Gamma（买方）并承担每日负 Theta。想让这笔头寸赚钱，核心需要发生什么？", "实际实现波动率高于买入时的隐含波动率", "市场越平静横盘越好", "隐含波动率越跌越好", "0", "PnL ≈ ½Γ(ΔS)² + ΘΔt。只有标的走出比期权已定价波动更大的振幅（RV > IV），Gamma 收益才盖得过每日 Theta 租金。"],
    ["期权希腊字母", "盘中指数横盘微涨，同时隐含波动率（VIX）持续明显回落。在正 Vanna 仓位主导下，这往往会触发哪种做市商期货流？", "被迫持续买入期货平掉多余空头对冲", "被迫砸盘卖出期货", "没有任何对冲变化", "0", "正 Vanna 下 IV 下降会令虚值 Put 的 |Δ| 缩小，做市商原先用来对冲 Put 的空头期货过量，不得不持续买回期货，形成慢牛推力。"],
    ["期权希腊字母", "持有 10 张 Δ = +0.50 的 SPX 看涨期权（每点乘数 100 美元），其瞬时方向风险敞口大致相当于几手 ES 期货（每点 50 美元）？", "5 手 ES", "10 手 ES", "20 手 ES", "1", "10 张 × 0.50 × $100/点 = 每点 $500 敞口；1 手 ES 为 $50/点，500 ÷ 50 = 10 手 ES。别被期权权利金看似便宜蒙蔽了真实杠杆。"],
    ["资金与风险", "账户 20,000 美元，日内保证金 1,000 美元开 1 手 NQ（21,000 点，每点 20 美元）。这笔仓位的真实名义杠杆倍数是多少？", "0.05 倍", "21 倍", "2 倍", "1", "1 手 NQ 名义价值 = 21,000 × 20 = 420,000 美元，420,000 ÷ 20,000 = 21 倍。保证金低不等于杠杆低，反向 1% 就亏掉 4,200 美元（账户 21%）。"],
    ["资金与风险", "策略胜率 50%、平均盈亏比 2:1，满凯利比例是 25%。如果交易员嫌赚得慢，每笔押 60% 资金（超 2 倍凯利），长期结局会如何？", "收益翻倍更快", "净值波动大但长期必胜", "长期复合增长率转负并走向毁灭", "2", "凯利曲线是倒 U 形：超过满凯利后波动拖累剧增，超过 2 倍满凯利即便策略本身是正期望，几何复合收益也会变成负数。"],
    ["资金与风险", "两笔仓位标准差都是 100 美元，如果两者完全正相关（ρ = +1），合并后的总标准差是多少？", "约 141 美元", "200 美元", "100 美元", "1", "√(100² + 100² + 2×1×100×100) = 200 美元。只有当 ρ = 0 互不相关时才是 141 美元；同方向同时开 ES 和 NQ 几乎没有分散效果。"],
    ["资金与风险", "某 CTA 趋势策略平时小亏磨蹭，偶尔抓住超级大趋势暴涨，导致整体收益率标准差偏大。哪个绩效指标比夏普比率更能公平反映它的质量？", "索提诺比率（Sortino）与卡玛比率（Calmar）", "只看交易胜率", "只看最高单笔盈利", "0", "夏普比率把“向上暴赚”也算进分母波动惩罚了；索提诺只惩罚下行亏损波动，卡玛则直接衡量年化收益相对最大回撤的效率。"],
    ["资金与风险", "你的主力期货品种最近 20 日 ATR 突然从 100 点翻倍到 200 点，按波动率目标定仓原则，手数应该怎么调整？", "加倍手数博大行情", "保持固定手数不变", "手数减半以维持单笔美元风险恒定", "2", "波动率翻倍意味着相同手数承担双倍美元风险。把仓位反比于波动率缩放，是防止危机波动期一次把全年利润亏光的核心护城河。"]
  ];

  const el=id=>document.getElementById(id);
  const contracts = {
    MNQ:[0.25,0.5,'equities/nasdaq/micro-e-mini-nasdaq-100'],
    NQ:[0.25,5,'equities/nasdaq/e-mini-nasdaq-100'],
    MES:[0.25,1.25,'equities/sp/micro-e-mini-sandp-500'],
    ES:[0.25,12.5,'equities/sp/e-mini-sandp500'],
    MGC:[0.1,1,'metals/precious/e-micro-gold'],
    GC:[0.1,10,'metals/precious/gold'],
    MCL:[0.01,1,'energy/crude-oil/micro-wti-crude-oil'],
    CL:[0.01,10,'energy/crude-oil/light-sweet-crude'],
    '6E':[0.00005,6.25,'fx/g10/euro-fx']
  };
  const fmt=(v,d=3)=>Number.isFinite(v)?v.toLocaleString('zh-CN',{maximumFractionDigits:d}):'—';

  // 标准正态分布 PDF 与 CDF（用于 Black-Scholes 期权定价与希腊字母精确计算）
  function normPdf(x){ return Math.exp(-0.5*x*x)/Math.sqrt(2*Math.PI); }
  function normCdf(x){
    const sign=x<0?-1:1;
    const z=Math.abs(x)/Math.sqrt(2);
    const t=1/(1+0.3275911*z);
    const erf=1-((((1.061405429*t-1.453152027)*t+1.421413741)*t-0.284496736)*t+0.254829592)*t*Math.exp(-z*z);
    return 0.5*(1+sign*erf);
  }
  function blackScholes(S,K,days,ivPct,rPct,isCall){
    const T=Math.max(days,0.01)/365;
    const sigma=ivPct/100;
    const r=rPct/100;
    const sqrtT=Math.sqrt(T);
    const d1=(Math.log(S/K)+(r+0.5*sigma*sigma)*T)/(sigma*sqrtT);
    const d2=d1-sigma*sqrtT;
    const pdf=normPdf(d1);
    const disc=Math.exp(-r*T);
    const price=isCall ? S*normCdf(d1)-K*disc*normCdf(d2) : K*disc*normCdf(-d2)-S*normCdf(-d1);
    const delta=isCall ? normCdf(d1) : normCdf(d1)-1;
    const gamma=pdf/(S*sigma*sqrtT);
    const vega=(S*pdf*sqrtT)/100; // per 1% IV change
    const thetaAnnual=isCall
      ? -(S*pdf*sigma)/(2*sqrtT) - r*K*disc*normCdf(d2)
      : -(S*pdf*sigma)/(2*sqrtT) + r*K*disc*normCdf(-d2);
    const thetaDay=thetaAnnual/365;
    const vanna=(-pdf*d2/sigma)/100; // delta change per 1% IV change
    const charmAnnual=-pdf*(2*r*T-d2*sigma*sqrtT)/(2*T*sigma*sqrtT);
    const charmDay=charmAnnual/365; // delta change per calendar day
    return {price,delta,gamma,thetaDay,vega,vanna,charmDay};
  }

  const calcs=[
    {title:'止损与手数', fields:[['预算（美元）',100],['止损（跳）',20],['往返滑点（跳）',2],['每手往返费用（美元）',2]],
     err:'请输入非负金额，止损至少 1 跳，跳数用整数。',
     run([budget,ticks,slip,fee],symbol) {
       const [tick,usd,path]=contracts[symbol];
       if (!Number.isInteger(ticks)||!ticks||!Number.isInteger(slip)) return;
       const risk=(ticks+slip)*usd+fee;
       const size=Math.floor(Math.round(budget*100)/Math.round(risk*100));
       return [`${size} 手`, `每手计划损失 $${fmt(risk)}，合计 $${fmt(size*risk)}`,
         `${symbol} 每跳 ${tick} 点，价值 $${usd}。止损 ${fmt(ticks*tick,4)} 点。每手按（${ticks} + ${slip}）× ${usd} + ${fee} 估算。${size?'仅按预算演算，未检查保证金。跳空可能扩大损失。':'当前预算不足一手，不要为了凑一手随意缩短止损。'}`,
         `https://www.cmegroup.com/markets/${path}/specs`];
     }},
    {title:'期权希腊字母', fields:[['标的现价 S',6000],['行权价 K',6000],['剩余天数（0DTE可填0.5）',7],['隐含波动率 IV（%）',18],['无风险利率（%）',4.5]],
     extra:'optionType',
     err:'标的价、行权价、剩余天数与隐含波动率必须为正数。',
     run([S,K,days,iv,r],optType){
       if(S<=0||K<=0||days<=0||iv<=0||iv>500)return;
       const isCall=optType!=='PUT';
       const g=blackScholes(S,K,days,iv,r,isCall);
       const regime=days<=1.5?'临近 0DTE 到期，Gamma 与 Theta 衰减极陡峭，盘中方向翻转速度极快。':
         Math.abs(S-K)/S<0.015?'当前接近平值（ATM），Gamma 与 Vega 暴露处于峰值区。':
         (isCall?S>K:S<K)?'当前处于实值（ITM），价格走势更贴近标的期货本身。':'当前处于虚值（OTM），全额为时间价值，务必警惕时间与 IV 双重磨损。';
       const grid=`<div class="greek-grid">
         <span><em>Delta (Δ)</em><b>${g.delta>=0?'+':''}${fmt(g.delta,4)}</b></span>
         <span><em>Gamma (Γ)</em><b>${fmt(g.gamma,5)}</b></span>
         <span><em>Theta (Θ/日)</em><b>${fmt(g.thetaDay,3)}</b></span>
         <span><em>Vega (ν/1%)</em><b>+${fmt(g.vega,3)}</b></span>
         <span><em>Vanna (/1%IV)</em><b>${g.vanna>=0?'+':''}${fmt(g.vanna,4)}</b></span>
         <span><em>Charm (/日)</em><b>${g.charmDay>=0?'+':''}${fmt(g.charmDay,4)}</b></span>
       </div>`;
       return [`权利金 ${fmt(g.price,2)} 点`, `${isCall?'看涨 Call':'看跌 Put'} · 等效 ${fmt(Math.abs(g.delta)*100,1)}% 标的敞口`, `${grid}<span class="greek-hint">${regime}</span>`];
     }},
    {title:'IV 预期波幅', fields:[['标的现价（如 SPX/ES）',6000],['年化 IV / VIX（%）',18],['观察交易日数（1=日内）',1]],
     err:'现价、IV 与交易日数必须为正数。',
     run([S,iv,days]){
       if(S<=0||iv<=0||days<=0||days>252)return;
       const movePct=(iv/100)*Math.sqrt(days/252);
       const movePts=S*movePct;
       const rule16=iv/16;
       return [`±${fmt(movePts,2)} 点（±${fmt(movePct*100,2)}%）`,
         `1σ 区间：${fmt(S-movePts,1)} ～ ${fmt(S+movePts,1)}（约 68% 概率）`,
         `2σ 极端区间（约 95%）：${fmt(S-2*movePts,1)} ～ ${fmt(S+2*movePts,1)}。按「16 法则」速算单日波幅约 ${fmt(rule16,2)}%（±${fmt(S*rule16/100,1)} 点）。`];
     }},
    {title:'胜率与期望',fields:[['胜率（%）',45],['平均毛利（美元）',100],['平均毛亏（正数）',60],['每笔平均成本（美元）',4]],
     err:'胜率应在 0 到 100 之间，平均毛利和毛亏应为正数。',
     run([p,w,l,c]){
       if(p>100||!w||!l)return;
       const req=100*(l+c)/(w+l);
       return [`$${fmt((p*w-(100-p)*l)/100-c)} / 笔`,req>100?'即使全赢也无法打平':`打平胜率 ${fmt(req)}%`,`${p}% × ${w} − ${fmt(100-p)}% × ${l} − ${c}。假定每笔只有赢、亏两种结果，所有成本只扣一次。`];
     }},
    {title:'凯利与安全仓位', fields:[['真实胜率（%）',45],['平均盈亏比（盈÷亏）',1.8],['保守折扣（建议 0.25~0.5）',0.25]],
     err:'胜率需在 0–100 之间，盈亏比与折扣系数需为正数。',
     run([pPct,b,frac]){
       if(pPct<=0||pPct>=100||b<=0||frac<=0||frac>1)return;
       const p=pPct/100;
       const kelly=p-(1-p)/b;
       if(kelly<=0){
         return ['0%（负期望勿下注）',`凯利值 ${fmt(kelly*100,2)}% ≤ 0`,'当前胜率与盈亏比组合为负期望或零期望，数学上最优仓位是空仓观望，不要靠加仓摊平翻本。'];
       }
       const safe=kelly*frac;
       return [`建议 ${fmt(safe*100,2)}% / 笔`,
         `满凯利 f* = ${fmt(kelly*100,2)}%（按 ${fmt(frac*100,0)}% 折扣）`,
         `实盘中单笔风险严禁超过 2 × f*（${fmt(Math.min(100,kelly*200),1)}%），否则高波动拖累会让正期望系统长期复利转负。个人交易通常再叠加 1%–2% 硬上限。`];
     }},
    {title:'波动率定仓', fields:[['账户权益（美元）',50000],['目标年化波动（%）',15],['单手合约名义价值（美元）',42000],['品种年化波动率（%）',24]],
     err:'所有输入均需为正数（例如 MNQ 在 21,000 点单手名义价值约 $42,000）。',
     run([eq,tgtVol,notional,instVol]){
       if(eq<=0||tgtVol<=0||notional<=0||instVol<=0)return;
       const exact=(eq*(tgtVol/100))/(notional*(instVol/100));
       const lots=Math.floor(exact);
       const lev=(lots*notional)/eq;
       return [`${lots} 手（理论 ${fmt(exact,2)} 手）`,
         `真实名义杠杆 ${fmt(lev,2)}x · 组合总名义 $${fmt(lots*notional,0)}`,
         `当品种波动率从 ${instVol}% 翻倍至 ${fmt(instVol*2,1)}% 时，建议手数同步减半至 ${Math.floor(exact/2)} 手，确保账户每日美元波动稳定在目标区间内。`];
     }},
    {title:'回撤与回本',fields:[['权益高点（美元）',10000],['当前权益（美元）',8000]],
     err:'高点必须为正，当前权益应在零和高点之间。',
     run([high,now]){
       if(!high||now>high)return;
       return [`回撤 ${fmt(100*(high-now)/high)}%`,now?`回本需要上涨 ${fmt(100*(high-now)/now)}%`:'本金归零，无法靠剩余本金回本',`相差 $${fmt(high-now)}。回撤用原高点作分母，回本涨幅用当前权益作分母。`];
     }},
    {title:'连亏概率',fields:[['单笔亏损概率（%）',50],['观察笔数（1 至 500）',50],['连续亏损笔数（1 至 50）',5]],
     err:'概率在 0 到 100 之间，笔数按标注范围填整数。',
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
  let mathGroup='全部';

  function setCalc(index) {
    calc=index;
    const c=calcs[index];
    el('mathTabs').innerHTML=calcs.map((v,i)=>`<button data-calc="${i}" aria-pressed="${i===calc}">${v.title}</button>`).join('');
    let extraHtml='';
    if(calc===0){
      extraHtml=`<label>合约<select id="mathSymbol">${Object.keys(contracts).map(v=>`<option>${v}</option>`).join('')}</select></label>`;
    }else if(c.extra==='optionType'){
      extraHtml=`<label>期权方向<select id="mathSymbol"><option value="CALL">看涨期权 (Call)</option><option value="PUT">看跌期权 (Put)</option></select></label>`;
    }
    el('mathInputs').innerHTML=extraHtml+
      c.fields.map(([label,v],i)=>`<label>${label}<input id="math${i}" type="number" inputmode="decimal" min="0" step="any" max="100000000" required value="${v}"></label>`).join('');
    compute();
  }
  function compute(){
    const c=calcs[calc], inputs=c.fields.map((_,i)=>el('math'+i));
    const ans=inputs.every(v=>v.validity.valid) && c.run(inputs.map(v=>v.valueAsNumber),el('mathSymbol')?.value);
    el('mathAnswer').innerHTML=ans?`<strong>${ans[0]}</strong><b>${ans[1]}</b><p>${ans[2]}</p>${ans[3]?`<a href="${ans[3]}" target="_blank" rel="noopener noreferrer">核对 CME 单边合约规格 ↗</a>`:''}`:
      c.err;
  }

  function renderMathLessons(){
    const groups=['全部',...new Set(lessons.map(x=>x[0]))];
    const tabsEl=el('mathGroupTabs');
    if(tabsEl){
      tabsEl.innerHTML=groups.map(g=>{
        const cnt=g==='全部'?lessons.length:lessons.filter(x=>x[0]===g).length;
        return `<button data-mgroup="${g}" aria-pressed="${g===mathGroup}">${g} (${cnt})</button>`;
      }).join('');
    }
    const listEl=el('mathLessonList');
    if(!listEl)return;
    const filtered=lessons.map((item,idx)=>({item,idx})).filter(({item})=>mathGroup==='全部'||item[0]===mathGroup);
    listEl.innerHTML=filtered.map(({item:[grp,tag,q,formula,example,note],idx},pos)=>`
      <details class="lab-lesson" ${pos===0?'open':''}>
        <summary><span>${String(idx+1).padStart(2,'0')} · ${tag}</span>${q}<em class="lesson-group-chip">${grp}</em></summary>
        <div class="lab-formula">${formula}</div>
        <p>${example}</p>
        <p>${note}</p>
      </details>
    `).join('');
  }

  function initMath(){
    const panel=el('view-study-math');
    panel.innerHTML=`<section class="glass-card lab-box">
      <div class="lab-head"><h3>实盘交易计算器（含期权希腊字母与波动定仓）</h3><button id="calcReset">恢复示例</button></div>
      <div class="lab-tabs" id="mathTabs"></div>
      <div class="calc-body"><div id="mathInputs"></div><div id="mathAnswer" aria-live="polite"></div></div>
    </section>
    <section class="glass-card lab-box">
      <div class="lab-head"><h3>核心交易数学必修课（${lessons.length} 节）</h3><div class="quiz-banner-actions"><button onclick="switchStudyView('textbooks')">📚 12 本经典教材精讲 →</button><button onclick="switchStudyView('quiz')">去交易脑筋急转弯刷题 →</button></div></div>
      <p>覆盖基础执行、期权一/二阶希腊字母与 GEX、凯利与波动率风控、概率统计绩效四大支柱。点开任意一节先算例子，再对照自己的交割单。</p>
      <div class="lab-tabs" id="mathGroupTabs"></div>
      <div id="mathLessonList"></div>
    </section>`;
    el('mathTabs').onclick=e=>{if (e.target.dataset.calc!==undefined)setCalc(+e.target.dataset.calc)};
    el('mathInputs').oninput=compute;
    el('mathInputs').onchange=compute;
    el('calcReset').onclick=()=>setCalc(calc);
    el('mathGroupTabs').onclick=e=>{
      if(e.target.dataset.mgroup){
        mathGroup=e.target.dataset.mgroup;
        renderMathLessons();
      }
    };
    setCalc(0);
    renderMathLessons();
  }

  const storage='tradelog_quiz_v1';
  const examStorage='tradelog_quiz_exam100_v1';
  const classicStorage='tradelog_quiz_classic333_v1';
  const fillStorage='tradelog_quiz_fill100_v1';
  const essayStorage='tradelog_quiz_essay60_v1';
  const wsStorage='tradelog_wallstreet100_v1';
  const tbStorage='tradelog_textbooks_v1';

  let allQuestions=questions;
  let choices={}, filter='全部', index=0, gridPage=0;
  let examMode=false, examIds=[], examChoices={}, examFilter='全部', examPos=0;
  let quizLoaded=false;
  let quizTab='mcq'; // 'mcq' (1000 选择题) | 'classic' (333 经典翻卡) | 'fill' (100 填空速算) | 'essay' (60 实战主观题)
  let classicChapters=[], classicItems=[], classicMarks={}, classicChapter='ALL', classicStatus='ALL', classicQuery='', classicRandomIds=null, classicExpandAll=false, classicLoaded=false;
  let fillItems=[], fillLoaded=false, fillState={}, fillTopic='全部', fillStatus='ALL', fillQuery='', fillRandomIds=null, fillPage=0;
  let essayItems=[], essayLoaded=false, essayState={}, essayTopic='全部', essayDiff='ALL', essayStatus='ALL', essayQuery='', essayRandomIds=null, essayPage=0;
  const essayOpenIds=new Set();
  let wsItems=[], wsLoaded=false, wsMarks={}, wsCategory='全部', wsFirm='ALL', wsDiff='ALL', wsStatus='ALL', wsQuery='', wsRandomIds=null, wsMockMode=false, wsExpandAll=false, wsPage=0;
  const wsOpenAnsIds=new Set();
  let tbBooks=[], tbLoaded=false, tbState={done:{},notes:{},lastBook:'',lastChap:0}, tbCategory='全部', tbAuth='ALL', tbQuery='', tbActiveBook='', tbActiveChap=0;
  const wsFirmBuckets=[
    ['Jane Street', ['jane street']],
    ['Citadel', ['citadel']],
    ['Optiver', ['optiver']],
    ['SIG', ['sig']],
    ['Two Sigma / D. E. Shaw', ['two sigma', 'd. e. shaw', 'd.e. shaw']],
    ['IMC / Akuna / Jump / HRT', ['imc', 'akuna', 'jump', 'hrt', 'virtu', 'five rings']],
    ['高盛 / 摩根投行', ['高盛', 'goldman', '摩根', 'morgan', 'j.p. morgan', 'pimco', '投行']]
  ];
  function matchWsFirm(item, bucketKey){
    if(bucketKey==='ALL')return true;
    const found=wsFirmBuckets.find(([k])=>k===bucketKey);
    if(!found)return true;
    const f=String(item.firm||'').toLowerCase();
    return found[1].some(kw=>f.includes(kw));
  }

  function loadSavedQuiz(){
    try {
      const saved=JSON.parse(localStorage.getItem(storage));
      if(saved && typeof saved==='object'){
        Object.entries(saved).forEach(([k,v])=>{
          const idx=+k;
          if(Number.isInteger(idx)&&idx>=0&&[0,1,2].includes(v))choices[idx]=v;
        });
      }
    } catch {}
    try {
      const ex=JSON.parse(localStorage.getItem(examStorage));
      if(ex && Array.isArray(ex.ids) && ex.ids.length>0){
        examIds=ex.ids.filter(n=>Number.isInteger(n)&&n>=0);
        examChoices=ex.choices && typeof ex.choices==='object'?ex.choices:{};
        examMode=!!ex.active && examIds.length>0;
        examPos=Math.max(0,Math.min(Number(ex.pos)||0,Math.max(0,examIds.length-1)));
      }
    } catch {}
    try {
      const cm=JSON.parse(localStorage.getItem(classicStorage));
      if(cm && typeof cm==='object')classicMarks=cm;
    } catch {}
    try {
      const fs=JSON.parse(localStorage.getItem(fillStorage));
      if(fs && typeof fs==='object')fillState=fs;
    } catch {}
    try {
      const es=JSON.parse(localStorage.getItem(essayStorage));
      if(es && typeof es==='object')essayState=es;
    } catch {}
    try {
      const wm=JSON.parse(localStorage.getItem(wsStorage));
      if(wm && typeof wm==='object')wsMarks=wm;
    } catch {}
    try {
      const ts=JSON.parse(localStorage.getItem(tbStorage));
      if(ts && typeof ts==='object'){
        tbState={
          done:ts.done && typeof ts.done==='object'?ts.done:{},
          notes:ts.notes && typeof ts.notes==='object'?ts.notes:{},
          lastBook:typeof ts.lastBook==='string'?ts.lastBook:'',
          lastChap:Number.isInteger(ts.lastChap)?ts.lastChap:0
        };
      }
    } catch {}
  }
  loadSavedQuiz();

  function saveQuizState(){
    try{
      localStorage.setItem(storage,JSON.stringify(choices));
      localStorage.setItem(examStorage,JSON.stringify({active:examMode,ids:examIds,choices:examChoices,pos:examPos}));
      localStorage.setItem(classicStorage,JSON.stringify(classicMarks));
      localStorage.setItem(fillStorage,JSON.stringify(fillState));
      localStorage.setItem(essayStorage,JSON.stringify(essayState));
      localStorage.setItem(wsStorage,JSON.stringify(wsMarks));
      localStorage.setItem(tbStorage,JSON.stringify(tbState));
    }catch{
      const note=el('quizSave');
      if(note)note.textContent='浏览器未能保存进度，本次仍可练习。';
    }
  }

  // 跨分类均衡分层随机抽取 N 道题（优先抽尚未做过的题，保证覆盖全部新手雷区）
  function drawRandom100(count=100){
    const target=Math.min(count,allQuestions.length);
    const byCat=new Map();
    allQuestions.forEach((q,i)=>{
      const cat=q[0]||'综合';
      if(!byCat.has(cat))byCat.set(cat,[]);
      byCat.get(cat).push(i);
    });
    const shuffle=arr=>{
      const a=arr.slice();
      for(let i=a.length-1;i>0;i--){
        const j=Math.floor(Math.random()*(i+1));
        [a[i],a[j]]=[a[j],a[i]];
      }
      return a;
    };
    // 每个分类内优先排未做过的题，再排已做过的题（各自随机洗牌）
    const buckets=[...byCat.values()].map(ids=>{
      const unseen=shuffle(ids.filter(i=>choices[i]===undefined));
      const seen=shuffle(ids.filter(i=>choices[i]!==undefined));
      return [...unseen,...seen];
    });
    const picked=[];
    const pickedSet=new Set();
    // 轮询分层抽样保证各专题分布均匀
    const order=shuffle(buckets.map((_,i)=>i));
    let round=0;
    while(picked.length<target){
      let progressed=false;
      for(const bi of order){
        if(picked.length>=target)break;
        const b=buckets[bi];
        if(round<b.length){
          const qid=b[round];
          if(!pickedSet.has(qid)){pickedSet.add(qid);picked.push(qid);progressed=true}
        }
      }
      if(!progressed)break;
      round++;
    }
    examIds=shuffle(picked);
    examChoices={};
    examFilter='全部';
    examPos=0;
    examMode=true;
    saveQuizState();
    drawQuiz();
    el('view-study-quiz')?.scrollIntoView({block:'start'});
  }

  const done=i=>choices[i]!==undefined;
  const correct=i=>allQuestions[i] && choices[i]===+allQuestions[i][5];
  const examDone=pos=>examChoices[pos]!==undefined;
  const examCorrect=pos=>{
    const qid=examIds[pos];
    return allQuestions[qid] && examChoices[pos]===+allQuestions[qid][5];
  };

  function quizData(){
    return allQuestions.map((_,i)=>i).filter(i=>filter==='全部'||filter===allQuestions[i][0]||
      (filter==='错题' && done(i) && !correct(i))||(filter==='未做' && !done(i)));
  }

  function examData(){
    return examIds.map((_,pos)=>pos).filter(pos=>{
      if(examFilter==='全部')return true;
      if(examFilter==='未答')return !examDone(pos);
      if(examFilter==='错题')return examDone(pos) && !examCorrect(pos);
      return true;
    });
  }

  function drawClassicRandom(count){
    if(!classicItems.length)return;
    const target=Math.min(count,classicItems.length);
    const shuffle=arr=>{const a=arr.slice();for(let i=a.length-1;i>0;i--){const j=Math.floor(Math.random()*(i+1));[a[i],a[j]]=[a[j],a[i]]}return a};
    const unseen=shuffle(classicItems.filter(x=>!classicMarks[x.id]).map(x=>x.id));
    const seen=shuffle(classicItems.filter(x=>!!classicMarks[x.id]).map(x=>x.id));
    classicRandomIds=[...unseen,...seen].slice(0,target);
    classicChapter='ALL';
    classicStatus='ALL';
    classicQuery='';
    classicExpandAll=false;
    drawQuiz();
  }

  function shuffleArr(arr){
    const a=arr.slice();
    for(let i=a.length-1;i>0;i--){
      const j=Math.floor(Math.random()*(i+1));
      [a[i],a[j]]=[a[j],a[i]];
    }
    return a;
  }

  function diffMeta(d, isWs=false){
    const n=Number(d)||1;
    if(isWs){
      if(n>=3)return ['★★★ 量化终面','ws-diff-3'];
      if(n===2)return ['★★ 面试主力','ws-diff-2'];
      return ['★ 经典热身','ws-diff-1'];
    }
    if(n>=3)return ['★★★ 高级综合','ws-diff-3'];
    if(n===2)return ['★★ 进阶推演','ws-diff-2'];
    return ['★ 基础实战','ws-diff-1'];
  }

  function normalizeTextAns(s){
    return String(s??'')
      .trim()
      .replace(/[−–—]/g,'-')
      .toLowerCase()
      .replace(/[\s　]+/g,'');
  }

  function stripUnitAns(s){
    return normalizeTextAns(s)
      .replace(/[,，]/g,'')
      .replace(/^[+$￥¥]+/,'')
      .replace(/(美元|美金|元|手|张|点|跳|倍|次|天|日|个|只|份|%|％|usd|\$)$/i,'')
      .replace(/(\d)r$/i,'$1');
  }

  function parseNumericAns(raw){
    const cleaned=stripUnitAns(raw);
    if(!cleaned)return NaN;
    if(/^[+-]?\d+(?:\.\d+)?$/.test(cleaned))return parseFloat(cleaned);
    const frac=cleaned.match(/^([+-]?\d+(?:\.\d+)?)\/(\d+(?:\.\d+)?)$/);
    if(frac){
      const den=parseFloat(frac[2]);
      if(den!==0)return parseFloat(frac[1])/den;
    }
    return NaN;
  }

  function gradeFill(item, rawInput){
    const raw=String(rawInput??'').trim();
    if(!raw)return false;
    const normRaw=normalizeTextAns(raw);
    const stripRaw=stripUnitAns(raw);
    const candidates=new Set();
    (Array.isArray(item.answers)?item.answers:[]).forEach(a=>{
      candidates.add(normalizeTextAns(a));
      candidates.add(stripUnitAns(a));
    });
    if(item.displayAnswer){
      candidates.add(normalizeTextAns(item.displayAnswer));
      candidates.add(stripUnitAns(item.displayAnswer));
      const head=String(item.displayAnswer).split(/[（(]/)[0].trim();
      if(head){
        candidates.add(normalizeTextAns(head));
        candidates.add(stripUnitAns(head));
      }
    }
    candidates.delete('');
    if(candidates.has(normRaw) || (stripRaw && candidates.has(stripRaw)))return true;
    if(typeof item.numeric==='number' && Number.isFinite(item.numeric)){
      const val=parseNumericAns(raw);
      if(Number.isFinite(val)){
        const tol=Math.max(Number(item.tolerance)||0, 1e-6);
        if(Math.abs(val-item.numeric)<=tol)return true;
      }
    }
    return false;
  }

  function drawFillRandom(count){
    if(!fillItems.length)return;
    const target=Math.min(count,fillItems.length);
    const unseen=shuffleArr(fillItems.filter(x=>!fillState[x.id]).map(x=>x.id));
    const seen=shuffleArr(fillItems.filter(x=>!!fillState[x.id]).map(x=>x.id));
    fillRandomIds=[...unseen,...seen].slice(0,target);
    fillTopic='全部';
    fillStatus='ALL';
    fillQuery='';
    fillPage=0;
    drawQuiz();
  }

  function drawEssayRandom(count){
    if(!essayItems.length)return;
    const target=Math.min(count,essayItems.length);
    const unseen=shuffleArr(essayItems.filter(x=>!(essayState[x.id]?.status==='ok')).map(x=>x.id));
    const seen=shuffleArr(essayItems.filter(x=>essayState[x.id]?.status==='ok').map(x=>x.id));
    essayRandomIds=[...unseen,...seen].slice(0,target);
    essayTopic='全部';
    essayDiff='ALL';
    essayStatus='ALL';
    essayQuery='';
    essayPage=0;
    drawQuiz();
  }

  function drawWsRandom(count, isMock=false){
    if(!wsItems.length)return;
    const target=Math.min(count,wsItems.length);
    if(isMock){
      // 终面压力模拟：优先从各流派分层抽取 3 星终面题 + 2 星主力题（优先未看）
      const byCat=new Map();
      wsItems.filter(x=>Number(x.difficulty)>=2).forEach(x=>{
        if(!byCat.has(x.category))byCat.set(x.category,[]);
        byCat.get(x.category).push(x);
      });
      const buckets=[...byCat.values()].map(arr=>{
        const d3u=shuffleArr(arr.filter(x=>Number(x.difficulty)===3 && !wsMarks[x.id]).map(x=>x.id));
        const d2u=shuffleArr(arr.filter(x=>Number(x.difficulty)===2 && !wsMarks[x.id]).map(x=>x.id));
        const d3s=shuffleArr(arr.filter(x=>Number(x.difficulty)===3 && !!wsMarks[x.id]).map(x=>x.id));
        const d2s=shuffleArr(arr.filter(x=>Number(x.difficulty)===2 && !!wsMarks[x.id]).map(x=>x.id));
        return [...d3u,...d2u,...d3s,...d2s];
      });
      const picked=[], pickedSet=new Set();
      const order=shuffleArr(buckets.map((_,i)=>i));
      let round=0;
      while(picked.length<target){
        let progressed=false;
        for(const bi of order){
          if(picked.length>=target)break;
          if(round<buckets[bi].length){
            const id=buckets[bi][round];
            if(!pickedSet.has(id)){pickedSet.add(id);picked.push(id);progressed=true}
          }
        }
        if(!progressed)break;
        round++;
      }
      wsRandomIds=shuffleArr(picked);
      wsMockMode=true;
    }else{
      const unseen=shuffleArr(wsItems.filter(x=>!wsMarks[x.id]).map(x=>x.id));
      const seen=shuffleArr(wsItems.filter(x=>!!wsMarks[x.id]).map(x=>x.id));
      wsRandomIds=[...unseen,...seen].slice(0,target);
      wsMockMode=false;
    }
    wsCategory='全部';
    wsFirm='ALL';
    wsDiff='ALL';
    wsStatus='ALL';
    wsQuery='';
    wsExpandAll=false;
    wsPage=0;
    drawWallstreet();
  }

  function pagerHtml(total, pageSize, currentPage, attrName){
    const pages=Math.max(1,Math.ceil(total/pageSize));
    if(pages<=1)return '';
    const start=currentPage*pageSize+1;
    const end=Math.min((currentPage+1)*pageSize,total);
    return `<div class="list-pager">
      <span>显示第 ${start}–${end} 题（共 ${total} 题 · 第 ${currentPage+1} / ${pages} 页）</span>
      <div class="lab-tabs">
        <button data-${attrName}="${Math.max(0,currentPage-1)}" ${currentPage===0?'disabled':''}>← 上一页</button>
        ${Array.from({length:pages},(_,p)=>`<button data-${attrName}="${p}" aria-pressed="${p===currentPage}">${p+1}</button>`).join('')}
        <button data-${attrName}="${Math.min(pages-1,currentPage+1)}" ${currentPage>=pages-1?'disabled':''}>下一页 →</button>
      </div>
    </div>`;
  }

  function modeSwitcherHtml(){
    const classicCount=classicItems.length||333;
    const fillCount=fillItems.length||100;
    const essayCount=essayItems.length||60;
    const wsCount=wsItems.length||300;
    return `<div class="quiz-mode-switch quiz-mode-4">
      <button data-qtab="mcq" aria-pressed="${quizTab==='mcq'}">📝 实战选择题 <em>${allQuestions.length}</em></button>
      <button data-qtab="classic" aria-pressed="${quizTab==='classic'}">💡 经典翻卡 <em>${classicCount}</em></button>
      <button data-qtab="fill" aria-pressed="${quizTab==='fill'}">✏️ 填空速算 <em>${fillCount}</em></button>
      <button data-qtab="essay" aria-pressed="${quizTab==='essay'}">✍️ 实战主观题 <em>${essayCount}</em></button>
      <button type="button" class="quiz-ws-jump" onclick="switchStudyView('wallstreet')">🏛️ 华尔街金融急转弯 <em>${wsCount} →</em></button>
    </div>`;
  }

  function drawFill100(host){
    const total=fillItems.length;
    const okCount=fillItems.filter(x=>fillState[x.id]?.status==='ok').length;
    const wrongCount=fillItems.filter(x=>fillState[x.id]?.status==='wrong').length;
    const revealCount=fillItems.filter(x=>fillState[x.id]?.status==='reveal').length;
    const doneCount=okCount+wrongCount+revealCount;
    const gradedCount=okCount+wrongCount;
    const acc=gradedCount?Math.round(okCount*100/gradedCount):0;
    const term=fillQuery.trim().toLowerCase();
    const idSet=fillRandomIds?new Set(fillRandomIds):null;

    let list=fillItems.filter(x=>{
      if(idSet && !idSet.has(x.id))return false;
      if(!idSet && fillTopic!=='全部' && x.topic!==fillTopic)return false;
      const st=fillState[x.id]?.status||'';
      if(fillStatus==='unseen' && st)return false;
      if(fillStatus==='wrong' && st!=='wrong' && st!=='reveal')return false;
      if(fillStatus==='ok' && st!=='ok')return false;
      if(term && !`${x.id} ${x.topic} ${x.question} ${x.displayAnswer} ${x.explanation}`.toLowerCase().includes(term))return false;
      return true;
    });
    if(idSet){
      const orderMap=new Map(fillRandomIds.map((id,idx)=>[id,idx]));
      list.sort((a,b)=>(orderMap.get(a.id)??0)-(orderMap.get(b.id)??0));
    }

    const PAGE_SIZE=20;
    const totalPages=Math.max(1,Math.ceil(list.length/PAGE_SIZE));
    if(fillPage>=totalPages)fillPage=0;
    const pageList=list.slice(fillPage*PAGE_SIZE,(fillPage+1)*PAGE_SIZE);

    const topics=[...new Set(fillItems.map(x=>x.topic))];
    const topicCount=t=>fillItems.filter(x=>x.topic===t).length;
    const searchEl=host.querySelector('#fillSearch');
    const keepFocus=searchEl && document.activeElement===searchEl;
    const selPos=keepFocus?searchEl.selectionStart:null;

    host.innerHTML=`${modeSwitcherHtml()}<section class="glass-card lab-box">
      <div class="lab-head">
        <div>
          <h3>交易速算与核心概念填空（${total||100} 题）</h3>
          <span class="quiz-subline">${fillLoaded?`共 ${total} 题 · 已练 ${doneCount} · 答对 ${okCount}${gradedCount?`（批改正确率 ${acc}%）`:''} · 支持自动判分与容差校验`:'正在加载 100 道填空速算题…'}</span>
        </div>
        <div class="quiz-banner-actions">
          <button data-fill-rand="20" class="quiz-draw-btn">🎲 随机抽 20 题</button>
          <button data-fill-rand="50">随机抽 50 题</button>
          ${fillRandomIds?`<button data-fill-all>返回全部 ${total} 题</button>`:''}
        </div>
      </div>
      <progress value="${doneCount}" max="${Math.max(1,total)}"></progress>
      ${fillRandomIds?`<div class="quiz-exam-banner"><div><strong>🎲 填空速算随机抽测（${fillRandomIds.length} 题）</strong><span>直接输入数值或术语按回车即可自动判分。</span></div><div class="quiz-banner-actions"><button data-fill-rand="${fillRandomIds.length}" class="quiz-draw-btn">🔄 换一批</button><button data-fill-all>退出抽测</button></div></div>`:''}
      <div class="classic-controls">
        <input id="fillSearch" type="search" value="${escapeHtml(fillQuery)}" placeholder="搜索 F001、MNQ、凯利、Delta、16法则、回撤…" aria-label="搜索填空速算题">
      </div>
      <div class="lab-tabs">
        <button data-ftopic="全部" aria-pressed="${!fillRandomIds && fillTopic==='全部'}">全部主题 ${total}</button>
        ${topics.map(t=>`<button data-ftopic="${escapeHtml(t)}" aria-pressed="${!fillRandomIds && fillTopic===t}">${escapeHtml(t)} ${topicCount(t)}</button>`).join('')}
      </div>
      <div class="lab-tabs" style="margin-top:-6px">
        <button data-fstatus="ALL" aria-pressed="${fillStatus==='ALL'}">全部 ${fillRandomIds?fillRandomIds.length:total}</button>
        <button data-fstatus="unseen" aria-pressed="${fillStatus==='unseen'}">未答 ${total-doneCount}</button>
        <button data-fstatus="wrong" aria-pressed="${fillStatus==='wrong'}">答错/待巩固 ${wrongCount+revealCount}</button>
        <button data-fstatus="ok" aria-pressed="${fillStatus==='ok'}">已答对 ${okCount}</button>
      </div>
      <div class="classic-list">
        ${pageList.length?pageList.map(x=>{
          const st=fillState[x.id];
          const status=st?.status||'';
          const isNum=typeof x.numeric==='number' && Number.isFinite(x.numeric);
          return `<article class="classic-card ${status==='ok'?'is-ok':status==='wrong'?'is-miss':''}">
            <div class="classic-meta">
              <span>${escapeHtml(x.id)} · ${escapeHtml(x.topic)} <span class="fill-kind-chip">${isNum?'数值速算':'核心概念'}</span></span>
              ${status==='ok'?'<em class="tag-ok">✓ 答对了</em>':status==='wrong'?'<em class="tag-miss">× 再核对</em>':status==='reveal'?'<em class="fill-kind-chip">已看解析</em>':''}
            </div>
            <h4>${escapeHtml(x.question)}</h4>
            <div class="fill-input-row">
              <input type="text" class="fill-input" data-fill-input="${escapeHtml(x.id)}" value="${escapeHtml(st?.input||'')}" placeholder="${escapeHtml(x.placeholder||'输入答案后回车核对')}" ${status==='ok'?'readonly':''}>
              ${x.unit?`<span class="fill-unit-chip">单位：${escapeHtml(x.unit)}</span>`:''}
              ${status==='ok'
                ?`<button data-fill-retry="${escapeHtml(x.id)}">重填本题</button>`
                :`<button data-fill-submit="${escapeHtml(x.id)}" class="quiz-draw-btn">核对答案</button><button data-fill-reveal="${escapeHtml(x.id)}">直接看答案</button>`}
            </div>
            ${status?`<div class="fill-feedback ${status==='ok'?'right':status==='wrong'?'wrong':'reveal'}">
              <b>${status==='ok'?'答对了！':status==='wrong'?'和标准答案有偏差，对照下面步骤检查：':'参考答案与推导：'}　标准答案：${escapeHtml(x.displayAnswer)}</b>
              <p>${escapeHtml(x.explanation)}</p>
            </div>`:''}
          </article>`;
        }).join(''):`<p>当前筛选下没有匹配的填空题，试试清空关键词或切换筛选状态。</p>`}
      </div>
      ${pagerHtml(list.length,PAGE_SIZE,fillPage,'fpage')}
    </section>`;

    const inp=host.querySelector('#fillSearch');
    if(inp){
      inp.oninput=e=>{fillQuery=e.target.value;fillPage=0;drawQuiz()};
      if(keepFocus){inp.focus({preventScroll:true});if(selPos!==null)inp.setSelectionRange(selPos,selPos);}
    }
  }

  function drawEssay60(host){
    const total=essayItems.length;
    const okCount=essayItems.filter(x=>essayState[x.id]?.status==='ok').length;
    const revCount=essayItems.filter(x=>essayState[x.id]?.status==='review').length;
    const draftedCount=essayItems.filter(x=>(essayState[x.id]?.text||'').trim().length>0).length;
    const term=essayQuery.trim().toLowerCase();
    const idSet=essayRandomIds?new Set(essayRandomIds):null;

    let list=essayItems.filter(x=>{
      if(idSet && !idSet.has(x.id))return false;
      if(!idSet && essayTopic!=='全部' && x.topic!==essayTopic)return false;
      if(essayDiff!=='ALL' && String(x.difficulty)!==String(essayDiff))return false;
      const es=essayState[x.id]||{};
      const hasDraft=(es.text||'').trim().length>0;
      if(essayStatus==='undone' && (hasDraft || es.status))return false;
      if(essayStatus==='drafted' && !hasDraft)return false;
      if(essayStatus==='review' && es.status!=='review')return false;
      if(essayStatus==='ok' && es.status!=='ok')return false;
      if(term && !`${x.id} ${x.topic} ${x.title} ${x.question} ${x.reference} ${(x.checklist||[]).join(' ')}`.toLowerCase().includes(term))return false;
      return true;
    });
    if(idSet){
      const orderMap=new Map(essayRandomIds.map((id,idx)=>[id,idx]));
      list.sort((a,b)=>(orderMap.get(a.id)??0)-(orderMap.get(b.id)??0));
    }

    const PAGE_SIZE=15;
    const totalPages=Math.max(1,Math.ceil(list.length/PAGE_SIZE));
    if(essayPage>=totalPages)essayPage=0;
    const pageList=list.slice(essayPage*PAGE_SIZE,(essayPage+1)*PAGE_SIZE);

    const topics=[...new Set(essayItems.map(x=>x.topic))];
    const topicCount=t=>essayItems.filter(x=>x.topic===t).length;
    const searchEl=host.querySelector('#essaySearch');
    const keepFocus=searchEl && document.activeElement===searchEl;
    const selPos=keepFocus?searchEl.selectionStart:null;

    host.innerHTML=`${modeSwitcherHtml()}<section class="glass-card lab-box">
      <div class="lab-head">
        <div>
          <h3>期货/期权实战决策主观题（${total||60} 题）</h3>
          <span class="quiz-subline">${essayLoaded?`共 ${total} 题 · 已写草稿 ${draftedCount} · 已掌握 ${okCount} · 待复盘 ${revCount} · 草稿与自评勾选自动保存在本地`:'正在加载 60 道实战主观题…'}</span>
        </div>
        <div class="quiz-banner-actions">
          <button data-essay-rand="10" class="quiz-draw-btn">🎲 随机抽 10 题</button>
          <button data-essay-rand="5">随机抽 5 题</button>
          ${essayRandomIds?`<button data-essay-all>返回全部 ${total} 题</button>`:''}
        </div>
      </div>
      <progress value="${okCount}" max="${Math.max(1,total)}"></progress>
      ${essayRandomIds?`<div class="quiz-exam-banner"><div><strong>🎲 主观题随机场景演练（${essayRandomIds.length} 题）</strong><span>先独立写下你的预案，再展开参考思路逐条对照自评清单。</span></div><div class="quiz-banner-actions"><button data-essay-rand="${essayRandomIds.length}" class="quiz-draw-btn">🔄 换一批</button><button data-essay-all>退出演练</button></div></div>`:''}
      <div class="classic-controls">
        <input id="essaySearch" type="search" value="${escapeHtml(essayQuery)}" placeholder="搜索 E001、CPI、0DTE、GEX、吸收、连亏、报复交易…" aria-label="搜索主观实战题">
        <select id="essayDiffSel" aria-label="按难度筛选">
          <option value="ALL">全部难度</option>
          <option value="1" ${essayDiff==='1'?'selected':''}>★ 基础实战</option>
          <option value="2" ${essayDiff==='2'?'selected':''}>★★ 进阶推演</option>
          <option value="3" ${essayDiff==='3'?'selected':''}>★★★ 高级综合</option>
        </select>
      </div>
      <div class="lab-tabs">
        <button data-etopic="全部" aria-pressed="${!essayRandomIds && essayTopic==='全部'}">全部维度 ${total}</button>
        ${topics.map(t=>`<button data-etopic="${escapeHtml(t)}" aria-pressed="${!essayRandomIds && essayTopic===t}">${escapeHtml(t)} ${topicCount(t)}</button>`).join('')}
      </div>
      <div class="lab-tabs" style="margin-top:-6px">
        <button data-estatus="ALL" aria-pressed="${essayStatus==='ALL'}">全部 ${essayRandomIds?essayRandomIds.length:total}</button>
        <button data-estatus="undone" aria-pressed="${essayStatus==='undone'}">未作答</button>
        <button data-estatus="drafted" aria-pressed="${essayStatus==='drafted'}">已写草稿 ${draftedCount}</button>
        <button data-estatus="review" aria-pressed="${essayStatus==='review'}">待复盘 ${revCount}</button>
        <button data-estatus="ok" aria-pressed="${essayStatus==='ok'}">已掌握 ${okCount}</button>
      </div>
      <div class="classic-list">
        ${pageList.length?pageList.map(x=>{
          const es=essayState[x.id]||{};
          const text=es.text||'';
          const checks=Array.isArray(es.checks)?es.checks:[];
          const chkList=Array.isArray(x.checklist)?x.checklist:[];
          const checkedCount=chkList.filter((_,idx)=>!!checks[idx]).length;
          const [dLabel,dCls]=diffMeta(x.difficulty,false);
          const isOpen=essayOpenIds.has(x.id);
          return `<article class="classic-card ${es.status==='ok'?'is-ok':es.status==='review'?'is-miss':''}">
            <div class="classic-meta">
              <span>${escapeHtml(x.id)} · ${escapeHtml(x.topic)} <span class="ws-diff-chip ${dCls}">${dLabel}</span></span>
              ${es.status==='ok'?'<em class="tag-ok">✓ 已掌握</em>':es.status==='review'?'<em class="tag-miss">★ 待复盘</em>':text.trim()?`<em class="fill-kind-chip">✎ 已写 ${text.trim().length} 字</em>`:''}
            </div>
            <h4>${escapeHtml(x.title)}</h4>
            <p class="essay-prompt">${escapeHtml(x.question)}</p>
            <div class="essay-draft-wrap">
              <textarea class="essay-textarea" data-essay-input="${escapeHtml(x.id)}" rows="4" placeholder="先写下你的判断逻辑、仓位风控预案与执行失效条件（输入即自动保存在本地浏览器）…">${escapeHtml(text)}</textarea>
              <div class="essay-draft-meta">
                <span data-essay-count="${escapeHtml(x.id)}">${text.trim()?`已自动保存 · ${text.trim().length} 字`:'尚未作答（建议先写 3–5 条要点再看参考）'}</span>
                ${text.trim()?`<button type="button" data-eclear="${escapeHtml(x.id)}">清空草稿</button>`:''}
              </div>
            </div>
            <details class="essay-details" data-essay-details="${escapeHtml(x.id)}" ${isOpen?'open':''}>
              <summary data-essay-sum="${escapeHtml(x.id)}">展开参考实战思路与自评要点（已勾 ${checkedCount} / ${chkList.length} 项）</summary>
              <div class="lab-formula"><b>参考实战思路</b><p>${escapeHtml(x.reference)}</p></div>
              <div class="essay-checklist">
                <div class="essay-checklist-head">自我复盘打分清单（对照你的答案逐条勾选）：</div>
                ${chkList.map((pt,idx)=>`<label class="essay-check-item ${checks[idx]?'checked':''}">
                  <input type="checkbox" data-essay-check="${escapeHtml(x.id)}" data-chk-idx="${idx}" ${checks[idx]?'checked':''}>
                  <span>${escapeHtml(pt)}</span>
                </label>`).join('')}
              </div>
              <div class="classic-mark-row">
                <button data-emark="ok" data-eid="${escapeHtml(x.id)}" aria-pressed="${es.status==='ok'}">✓ 已掌握思路</button>
                <button data-emark="review" data-eid="${escapeHtml(x.id)}" aria-pressed="${es.status==='review'}">★ 标记待复盘</button>
              </div>
            </details>
          </article>`;
        }).join(''):`<p>当前筛选下没有匹配的主观题，试试清空关键词或切换筛选状态。</p>`}
      </div>
      ${pagerHtml(list.length,PAGE_SIZE,essayPage,'epage')}
    </section>`;

    const inp=host.querySelector('#essaySearch');
    if(inp){
      inp.oninput=e=>{essayQuery=e.target.value;essayPage=0;drawQuiz()};
      if(keepFocus){inp.focus({preventScroll:true});if(selPos!==null)inp.setSelectionRange(selPos,selPos);}
    }
    const dsel=host.querySelector('#essayDiffSel');
    if(dsel)dsel.onchange=e=>{essayDiff=e.target.value;essayPage=0;drawQuiz()};
  }

  function drawWallstreet(){
    const host=el('view-study-wallstreet');
    if(!host)return;
    const total=wsItems.length;
    const okCount=wsItems.filter(x=>wsMarks[x.id]==='ok').length;
    const revCount=wsItems.filter(x=>wsMarks[x.id]==='review').length;
    const doneCount=okCount+revCount;
    const term=wsQuery.trim().toLowerCase();
    const idSet=wsRandomIds?new Set(wsRandomIds):null;

    let list=wsItems.filter(x=>{
      if(idSet && !idSet.has(x.id))return false;
      if(!idSet && wsCategory!=='全部' && x.category!==wsCategory)return false;
      if(!idSet && wsFirm!=='ALL' && !matchWsFirm(x,wsFirm))return false;
      if(wsDiff!=='ALL' && String(x.difficulty)!==String(wsDiff))return false;
      const m=wsMarks[x.id]||'';
      if(wsStatus==='unseen' && m)return false;
      if(wsStatus==='review' && m!=='review')return false;
      if(wsStatus==='ok' && m!=='ok')return false;
      if(term && !`${x.id} ${x.category} ${x.firm} ${x.title} ${x.question} ${x.hint} ${x.answer} ${x.explanation} ${x.tradingLink}`.toLowerCase().includes(term))return false;
      return true;
    });
    if(idSet){
      const orderMap=new Map(wsRandomIds.map((id,idx)=>[id,idx]));
      list.sort((a,b)=>(orderMap.get(a.id)??0)-(orderMap.get(b.id)??0));
    }

    const PAGE_SIZE=20;
    const totalPages=Math.max(1,Math.ceil(list.length/PAGE_SIZE));
    if(wsPage>=totalPages)wsPage=0;
    const pageList=list.slice(wsPage*PAGE_SIZE,(wsPage+1)*PAGE_SIZE);

    const cats=[...new Set(wsItems.map(x=>x.category))];
    const catCount=c=>wsItems.filter(x=>x.category===c).length;
    const firmCount=k=>wsItems.filter(x=>matchWsFirm(x,k)).length;
    const searchEl=host.querySelector('#wsSearch');
    const keepFocus=searchEl && document.activeElement===searchEl;
    const selPos=keepFocus?searchEl.selectionStart:null;

    host.innerHTML=`<section class="glass-card lab-box ws-hero">
      <div class="lab-head">
        <div>
          <h3>🏛️ 华尔街金融脑筋急转弯（${total||300} 道经典面试真题）</h3>
          <span class="quiz-subline">${wsLoaded?`收录 Jane Street / Citadel / Optiver / SIG / Two Sigma / Akuna / 高盛等真题 · 共 ${total} 题 · 已悟透 ${okCount} · 待二刷 ${revCount} · 未看 ${total-doneCount}`:'正在加载 300 道华尔街金融脑筋急转弯…'}</span>
        </div>
        <div class="quiz-banner-actions">
          <button data-ws-mock="10" class="quiz-draw-btn">🎯 终面模拟 10 题</button>
          <button data-ws-rand="20">🎲 随机抽 20 题</button>
          <button data-ws-rand="50">随机抽 50 题</button>
          ${wsRandomIds?`<button data-ws-all>返回全部 ${total} 题</button>`:''}
          <button onclick="switchStudyView('textbooks')">📚 补底子：经典教材精讲 →</button>
          <button onclick="switchStudyView('quiz')">去交易实战题库 →</button>
        </div>
      </div>
      <p style="margin-bottom:4px">涵盖海盗分金币、拍卖博弈、最优停时、概率悖论、做市商报价与期权无套利、公共知识、随机过程与马尔可夫链、交易室费米估算与极速心算八大流派：先自己推演，卡壳点「启发提示」，再核对严密推导与实盘映射。</p>
      <progress value="${doneCount}" max="${Math.max(1,total)}"></progress>
      ${wsRandomIds?`<div class="quiz-exam-banner"><div><strong>${wsMockMode?`🎯 华尔街终面压力模拟（${wsRandomIds.length} 题 · 跨流派进阶/终面真题）`:`🎲 华尔街量化面试随机抽考（${wsRandomIds.length} 题）`}</strong><span>像真实终面一样：先口述/纸笔推导，再核对启发提示与严密答案。</span></div><div class="quiz-banner-actions"><button ${wsMockMode?`data-ws-mock="${wsRandomIds.length}"`:`data-ws-rand="${wsRandomIds.length}"`} class="quiz-draw-btn">🔄 换一套</button><button data-ws-all>退出抽考</button></div></div>`:''}
      <div class="classic-controls">
        <input id="wsSearch" type="search" value="${escapeHtml(wsQuery)}" placeholder="搜索 海盗、金币、Jane Street、Optiver、布朗运动、反射原理、费米、扑克、凯利…" aria-label="搜索华尔街金融脑筋急转弯">
        <select id="wsFirmSel" aria-label="按华尔街机构筛选" ${wsRandomIds?'disabled':''}>
          <option value="ALL">全部机构（${total} 题）</option>
          ${wsFirmBuckets.map(([k])=>`<option value="${escapeHtml(k)}" ${wsFirm===k?'selected':''}>${escapeHtml(k)}（${firmCount(k)} 题）</option>`).join('')}
        </select>
        <select id="wsDiffSel" aria-label="按难度筛选">
          <option value="ALL">全部难度</option>
          <option value="1" ${wsDiff==='1'?'selected':''}>★ 经典热身</option>
          <option value="2" ${wsDiff==='2'?'selected':''}>★★ 面试主力</option>
          <option value="3" ${wsDiff==='3'?'selected':''}>★★★ 量化终面</option>
        </select>
        <button data-ws-toggle>${wsExpandAll?'收起全部推导':'展开全部推导'}</button>
      </div>
      <div class="lab-tabs">
        <button data-wscat="全部" aria-pressed="${!wsRandomIds && wsCategory==='全部'}">全部流派 ${total}</button>
        ${cats.map(c=>`<button data-wscat="${escapeHtml(c)}" aria-pressed="${!wsRandomIds && wsCategory===c}">${escapeHtml(c)} ${catCount(c)}</button>`).join('')}
      </div>
      <div class="lab-tabs" style="margin-top:-6px">
        <button data-wsstatus="ALL" aria-pressed="${wsStatus==='ALL'}">全部 ${wsRandomIds?wsRandomIds.length:total}</button>
        <button data-wsstatus="unseen" aria-pressed="${wsStatus==='unseen'}">未看 ${total-doneCount}</button>
        <button data-wsstatus="review" aria-pressed="${wsStatus==='review'}">待二刷 ${revCount}</button>
        <button data-wsstatus="ok" aria-pressed="${wsStatus==='ok'}">已悟透 ${okCount}</button>
      </div>
    </section>
    <section class="glass-card lab-box">
      <div class="classic-list" style="margin-top:0">
        ${pageList.length?pageList.map(x=>{
          const m=wsMarks[x.id]||'';
          const [dLabel,dCls]=diffMeta(x.difficulty,true);
          const ansOpen=wsExpandAll || wsOpenAnsIds.has(x.id);
          return `<article class="classic-card ${m==='ok'?'is-ok':m==='review'?'is-miss':''}">
            <div class="classic-meta">
              <span style="display:flex;flex-wrap:wrap;align-items:center;gap:6px">
                <b>${escapeHtml(x.id)}</b> · ${escapeHtml(x.category)}
                <span class="ws-diff-chip ${dCls}">${dLabel}</span>
                ${x.firm?`<span class="ws-firm-chip">🏛️ ${escapeHtml(x.firm)}</span>`:''}
              </span>
              ${m==='ok'?'<em class="tag-ok">✓ 已悟透</em>':m==='review'?'<em class="tag-miss">★ 待二刷</em>':''}
            </div>
            <h4>${escapeHtml(x.title)}</h4>
            <p class="ws-question">${escapeHtml(x.question)}</p>
            ${x.hint?`<details class="ws-hint-box">
              <summary>💡 先看一点启发提示（不剧透答案）</summary>
              <p>${escapeHtml(x.hint)}</p>
            </details>`:''}
            <details class="ws-ans-box" ${ansOpen?'open':''}>
              <summary>🔓 揭晓严密推导与实盘交易映射</summary>
              <div class="lab-formula">
                <b>标准答案：${escapeHtml(x.answer)}</b>
                <p>${escapeHtml(x.explanation)}</p>
              </div>
              ${x.tradingLink?`<div class="ws-trading-link"><b>📈 华尔街思维 → 期货/期权实盘映射</b><p>${escapeHtml(x.tradingLink)}</p></div>`:''}
              <div class="classic-mark-row">
                <button data-wsmark="ok" data-wid="${escapeHtml(x.id)}" aria-pressed="${m==='ok'}">✓ 已悟透</button>
                <button data-wsmark="review" data-wid="${escapeHtml(x.id)}" aria-pressed="${m==='review'}">★ 收藏待二刷</button>
              </div>
            </details>
          </article>`;
        }).join(''):`<p>当前筛选下没有匹配的华尔街急转弯，试试清空关键词或切换分类。</p>`}
      </div>
      ${pagerHtml(list.length,PAGE_SIZE,wsPage,'wpage')}
    </section>`;

    const inp=host.querySelector('#wsSearch');
    if(inp){
      inp.oninput=e=>{wsQuery=e.target.value;wsPage=0;drawWallstreet()};
      if(keepFocus){inp.focus({preventScroll:true});if(selPos!==null)inp.setSelectionRange(selPos,selPos);}
    }
    const fsel=host.querySelector('#wsFirmSel');
    if(fsel)fsel.onchange=e=>{wsFirm=e.target.value;wsPage=0;drawWallstreet()};
    const dsel=host.querySelector('#wsDiffSel');
    if(dsel)dsel.onchange=e=>{wsDiff=e.target.value;wsPage=0;drawWallstreet()};
  }

  function initWallstreet(){
    drawWallstreet();
    const host=el('view-study-wallstreet');
    if(!host)return;
    host.onclick=e=>{
      const b=e.target.closest('button');
      if(!b)return;
      const data=b.dataset;
      if('wsMock' in data){drawWsRandom(+data.wsMock||10,true);return}
      if('wsRand' in data){drawWsRandom(+data.wsRand||20,false);return}
      if('wsAll' in data){wsRandomIds=null;wsMockMode=false;wsPage=0;drawWallstreet();return}
      if('wsToggle' in data){wsExpandAll=!wsExpandAll;if(!wsExpandAll)wsOpenAnsIds.clear();drawWallstreet();return}
      if('wscat' in data){wsCategory=data.wscat;wsRandomIds=null;wsPage=0;drawWallstreet();return}
      if('wsstatus' in data){wsStatus=data.wsstatus;wsPage=0;drawWallstreet();return}
      if('wpage' in data){wsPage=+data.wpage;drawWallstreet();host.scrollIntoView({block:'start'});return}
      if('wsmark' in data && data.wid){
        wsOpenAnsIds.add(data.wid);
        wsMarks[data.wid]=wsMarks[data.wid]===data.wsmark?'':data.wsmark;
        if(!wsMarks[data.wid])delete wsMarks[data.wid];
        saveQuizState();
        drawWallstreet();
        return;
      }
    };
  }

  function totalTbChapters(){
    return tbBooks.reduce((n,b)=>n+(Array.isArray(b.chapters)?b.chapters.length:0),0);
  }
  function doneTbChapters(book){
    if(book)return (book.chapters||[]).filter(c=>!!tbState.done[c.id]).length;
    return tbBooks.reduce((n,b)=>n+(b.chapters||[]).filter(c=>!!tbState.done[c.id]).length,0);
  }

  function drawTextbooks(){
    const host=el('view-study-textbooks');
    if(!host)return;
    const totalBooks=tbBooks.length;
    const totalChaps=totalTbChapters();
    const doneChaps=doneTbChapters();

    // 精读某本教材的某一章
    const activeBook=tbActiveBook?tbBooks.find(b=>b.id===tbActiveBook):null;
    if(activeBook && Array.isArray(activeBook.chapters) && activeBook.chapters.length){
      const chIdx=Math.max(0,Math.min(tbActiveChap,activeBook.chapters.length-1));
      tbActiveChap=chIdx;
      const ch=activeBook.chapters[chIdx];
      const bookDone=doneTbChapters(activeBook);
      const isDone=!!tbState.done[ch.id];
      const myNote=tbState.notes[ch.id]||'';
      const hasPrev=chIdx>0;
      const hasNext=chIdx<activeBook.chapters.length-1;
      const curBookIdx=tbBooks.findIndex(b=>b.id===activeBook.id);
      const nextBook=curBookIdx>=0 && curBookIdx<tbBooks.length-1?tbBooks[curBookIdx+1]:null;

      // 按篇分组目录（兼容 6 章简版和 24 章全书完整版）
      const hasParts=activeBook.chapters.some(c=>!!c.part);
      let navHtml='';
      if(hasParts){
        const partOrder=[];
        const partMap=new Map();
        activeBook.chapters.forEach((c,idx)=>{
          const pname=c.part||'正文章节';
          if(!partMap.has(pname)){partMap.set(pname,[]);partOrder.push(pname);}
          partMap.get(pname).push({c,idx});
        });
        const curPart=ch.part||partOrder[0];
        const curGroup=partMap.get(curPart)||[];
        navHtml=`<div class="tb-part-bar">
          <div class="tb-part-cur">当前篇章：<b>${escapeHtml(curPart)}</b>（本篇 ${curGroup.length} 章 · 全书 ${activeBook.chapters.length} 章）</div>
          ${partOrder.length>1?`<div class="tb-part-tabs">
            ${partOrder.map((pn,pi)=>{
              const items=partMap.get(pn);
              const firstIdx=items[0].idx;
              const pDone=items.filter(({c})=>!!tbState.done[c.id]).length;
              const shortLabel=pn.split('：')[0]||`第 ${pi+1} 篇`;
              return `<button data-tb-chap="${firstIdx}" aria-pressed="${pn===curPart}" title="${escapeHtml(pn)}">${escapeHtml(shortLabel)} (${pDone}/${items.length})</button>`;
            }).join('')}
          </div>`:''}
          <div class="tb-chapter-pills">
            ${curGroup.map(({c,idx})=>`<button data-tb-chap="${idx}" class="${tbState.done[c.id]?'is-done':''}" aria-current="${idx===chIdx}">第 ${c.num} 章${tbState.done[c.id]?' ✓':''}</button>`).join('')}
          </div>
          <details class="tb-syllabus">
            <summary>📖 展开全书完整目录（${partOrder.length} 大篇 · 共 ${activeBook.chapters.length} 章）</summary>
            <div class="tb-syllabus-body">
              ${partOrder.map(pn=>{
                const items=partMap.get(pn);
                const pDone=items.filter(({c})=>!!tbState.done[c.id]).length;
                return `<div class="tb-syl-group">
                  <div class="tb-syl-head"><b>${escapeHtml(pn)}</b><span>${pDone}/${items.length} 章</span></div>
                  <div class="tb-syl-list">
                    ${items.map(({c,idx})=>`<button data-tb-chap="${idx}" class="${tbState.done[c.id]?'is-done':''}" aria-current="${idx===chIdx}"><span>第 ${String(c.num).padStart(2,'0')} 章${tbState.done[c.id]?' ✓':''}</span><em>${escapeHtml(c.title)}</em>${(c.sourceRef||c.hullRef)?`<small>${escapeHtml(c.sourceRef||c.hullRef)}</small>`:''}</button>`).join('')}
                  </div>
                </div>`;
              }).join('')}
            </div>
          </details>
        </div>`;
      }else{
        navHtml=`<div class="tb-chapter-pills">
          ${activeBook.chapters.map((c,idx)=>`<button data-tb-chap="${idx}" class="${tbState.done[c.id]?'is-done':''}" aria-current="${idx===chIdx}">第 ${c.num} 章${tbState.done[c.id]?' ✓':''}</button>`).join('')}
        </div>`;
      }

      const formulasHtml=Array.isArray(ch.formulas) && ch.formulas.length
        ?`<div class="tb-block tb-block-formulas">
          <span class="tb-block-label">🧾 本章核心公式人话词典（${ch.formulas.length} 条）</span>
          <div class="tb-formula-list">
            ${ch.formulas.map(f=>`<div class="tb-formula-item"><code>${escapeHtml(f.expr)}</code><span>${escapeHtml(f.plain)}</span></div>`).join('')}
          </div>
        </div>`:'';

      const workedHtml=ch.workedExample
        ?`<div class="tb-block tb-block-worked">
          <span class="tb-block-label">🧮 完整手算例题（跟着数字算一遍彻底学会）</span>
          <p>${escapeHtml(ch.workedExample)}</p>
        </div>`:'';

      const exList=Array.isArray(ch.exercises) && ch.exercises.length
        ?ch.exercises
        :[{q:ch.checkQ,a:ch.checkA}];

      host.innerHTML=`<section class="glass-card lab-box ws-hero">
        <div class="lab-head">
          <div>
            <div style="display:flex;flex-wrap:wrap;align-items:center;gap:6px;font-size:12px;color:#3f6f5d;margin-bottom:4px">
              <b>${escapeHtml(activeBook.id)}</b> · ${escapeHtml(activeBook.category)} · ${escapeHtml(activeBook.level)} · 本书进度 ${bookDone} / ${activeBook.chapters.length} 章
              ${activeBook.authorityBadge?`<span class="tb-auth-chip tb-auth-${escapeHtml(activeBook.authorityType||'official')}">${escapeHtml(activeBook.authorityBadge)}</span>`:''}
              ${activeBook.fullEdition||activeBook.chapters.length>=15?`<span class="tb-full-chip">⭐ 全书完整精讲版</span>`:''}
            </div>
            <h3>${escapeHtml(activeBook.title)}</h3>
            <span class="quiz-subline">${escapeHtml(activeBook.originalTitle)}</span>
          </div>
          <div class="quiz-banner-actions">
            <button data-tb-back>← 返回 12 本教材总览</button>
            <button onclick="switchStudyView('wallstreet')">🏛️ 刷华尔街真题 →</button>
          </div>
        </div>
        ${activeBook.authorityNote?`<div class="tb-auth-banner tb-auth-${escapeHtml(activeBook.authorityType||'official')}">${escapeHtml(activeBook.authorityNote)}</div>`:''}
        <progress value="${bookDone}" max="${Math.max(1,activeBook.chapters.length)}"></progress>
        ${navHtml}
      </section>
      <section class="glass-card lab-box">
        <div class="lab-head">
          <div>
            <div style="display:flex;flex-wrap:wrap;align-items:center;gap:8px">
              <small style="color:#047857;font-weight:700">第 ${ch.num} / ${activeBook.chapters.length} 章 · ${escapeHtml(ch.id)}</small>
              ${(ch.sourceRef||ch.hullRef)?`<span class="fill-kind-chip">${escapeHtml(ch.sourceRef||ch.hullRef)}</span>`:''}
            </div>
            <h3 style="margin-top:4px">${escapeHtml(ch.title)}</h3>
          </div>
          <button data-tb-done="${escapeHtml(ch.id)}" class="${isDone?'quiz-draw-btn':''}">${isDone?'✓ 已学会本章（点击取消）':'✓ 标记本章已学会'}</button>
        </div>

        <div class="tb-block tb-block-one">
          <span class="tb-block-label">🎯 一句话大白话核心</span>
          <p>${escapeHtml(ch.oneLiner)}</p>
        </div>
        <div class="tb-block tb-block-analogy">
          <span class="tb-block-label">💡 生活化秒懂比喻</span>
          <p>${escapeHtml(ch.analogy)}</p>
        </div>
        <div class="tb-block tb-block-core">
          <span class="tb-block-label">📐 核心原理与推导深度人话精讲</span>
          <p>${escapeHtml(ch.coreExplain)}</p>
        </div>
        ${formulasHtml}
        ${workedHtml}
        <div class="tb-block tb-block-live">
          <span class="tb-block-label">📈 期货 / 期权实盘怎么用</span>
          <p>${escapeHtml(ch.liveExample)}</p>
        </div>
        <div class="tb-block tb-block-pitfall">
          <span class="tb-block-label">⚠️ 新手与考场最容易栽的坑</span>
          <p>${escapeHtml(ch.pitfall)}</p>
        </div>

        <div class="tb-check-card">
          <h5>✅ 本章课后自测（共 ${exList.length} 题 · 先自己想再点开核对）</h5>
          <div class="tb-ex-list">
            ${exList.map((ex,ei)=>`<div class="tb-ex-item">
              <p class="tb-ex-q"><b>练习 ${ei+1}：</b>${escapeHtml(ex.q)}</p>
              <details>
                <summary>展开解析与标准答案</summary>
                <div class="lab-formula" style="margin-top:8px"><p style="margin:0;white-space:pre-line">${escapeHtml(ex.a)}</p></div>
              </details>
            </div>`).join('')}
          </div>
        </div>

        <div class="essay-draft-wrap">
          <div style="font-size:13px;font-weight:600;color:#164a38;margin-bottom:5px">📝 我的本章学习笔记 / 顿悟（自动保存在本地浏览器）</div>
          <textarea class="essay-textarea" data-tb-note="${escapeHtml(ch.id)}" rows="3" placeholder="用自己的话复述一遍这一章的核心，或者记下准备如何用到自己明天的复盘里…">${escapeHtml(myNote)}</textarea>
          <div class="essay-draft-meta">
            <span data-tb-ncount="${escapeHtml(ch.id)}">${myNote.trim()?`已自动保存 · ${myNote.trim().length} 字`:'费曼学习法：写下 2 句你自己的理解记得最牢'}</span>
          </div>
        </div>

        <div class="lab-head" style="margin-top:14px">
          <button data-tb-chap="${chIdx-1}" ${hasPrev?'':'disabled'}>← 上一章</button>
          <div class="quiz-banner-actions">
            ${hasNext
              ?`<button data-tb-done-next="${escapeHtml(ch.id)}" data-next-chap="${chIdx+1}" class="quiz-draw-btn">✓ 学会了，进入第 ${chIdx+2} 章 →</button>`
              :(nextBook
                ?`<button data-tb-done-book="${escapeHtml(ch.id)}" data-next-book="${escapeHtml(nextBook.id)}" class="quiz-draw-btn">🎉 学完本书，开启《${escapeHtml(nextBook.id)}》→</button>`
                :`<button data-tb-done="${escapeHtml(ch.id)}" class="quiz-draw-btn">🏆 恭喜学完全部教材！</button>`)}
          </div>
        </div>
      </section>`;
      return;
    }

    // 总览书架视图（12 本经典教材 + 全文跨章检索）
    const cats=[...new Set(tbBooks.map(b=>b.category))];
    const term=tbQuery.trim().toLowerCase();
    const searchEl=host.querySelector('#tbSearch');
    const keepFocus=searchEl && document.activeElement===searchEl;
    const selPos=keepFocus?searchEl.selectionStart:null;

    // 找“继续学习”目标（优先上次打开，否则第一本未学完的下一章）
    let resumeBookId=tbState.lastBook, resumeChapIdx=tbState.lastChap||0;
    if(!tbBooks.some(b=>b.id===resumeBookId)){
      outer: for(const b of tbBooks){
        for(let ci=0;ci<(b.chapters||[]).length;ci++){
          if(!tbState.done[b.chapters[ci].id]){resumeBookId=b.id;resumeChapIdx=ci;break outer;}
        }
      }
      if(!resumeBookId && tbBooks[0]){resumeBookId=tbBooks[0].id;resumeChapIdx=0;}
    }

    // 搜索匹配章节
    const chapterHits=[];
    if(term){
      for(const b of tbBooks){
        if(tbCategory!=='全部' && b.category!==tbCategory)continue;
        if(tbAuth!=='ALL' && b.authorityType!==tbAuth)continue;
        (b.chapters||[]).forEach((c,ci)=>{
          const fText=(c.formulas||[]).map(f=>`${f.expr} ${f.plain}`).join(' ');
          const eText=(c.exercises||[]).map(e=>`${e.q} ${e.a}`).join(' ');
          const hay=`${b.id} ${b.title} ${b.originalTitle} ${b.category} ${b.authorityBadge||''} ${b.authorityNote||''} ${c.id} ${c.part||''} ${c.sourceRef||''} ${c.hullRef||''} ${c.title} ${c.oneLiner} ${c.analogy} ${c.coreExplain} ${c.workedExample||''} ${fText} ${eText} ${c.liveExample} ${c.pitfall}`.toLowerCase();
          if(hay.includes(term))chapterHits.push({book:b,chap:c,ci});
        });
      }
    }
    const filteredBooks=tbBooks.filter(b=>(tbCategory==='全部' || b.category===tbCategory) && (tbAuth==='ALL' || b.authorityType===tbAuth));
    const authCount=t=>tbBooks.filter(b=>b.authorityType===t).length;

    host.innerHTML=`<section class="glass-card lab-box ws-hero">
      <div class="lab-head">
        <div>
          <h3>📚 华尔街与交易经典教材通俗精讲（${totalBooks||12} 本 · ${totalChaps||180} 章）</h3>
          <span class="quiz-subline">${tbLoaded?`明确区分「🎓 大学官方教材 / 🏛️ 机构培训标准 / 🔥 实战派名著（非官方）」 · 已学会 ${doneChaps} / ${totalChaps} 章`:'正在加载 12 本经典教材精讲…'}</span>
        </div>
        <div class="quiz-banner-actions">
          ${resumeBookId?`<button data-tb-open="${escapeHtml(resumeBookId)}" data-tb-ochap="${resumeChapIdx}" class="quiz-draw-btn">▶ 继续学习</button>`:''}
          <button onclick="switchStudyView('wallstreet')">🏛️ 华尔街真题 →</button>
          <button onclick="switchStudyView('math')">📐 交易计算器 →</button>
        </div>
      </div>
      <p style="margin-bottom:4px">每本书均明确注释「是否为大学/MFE/CFA 官方教材」与适用边界（例如特别注明 Al Brooks 价格行为学属高人气民间实战派体系、非学院或交易所官方教材），把 12 本经典全部拆成大白话互动课。</p>
      <progress value="${doneChaps}" max="${Math.max(1,totalChaps)}"></progress>
      <div class="classic-controls">
        <input id="tbSearch" type="search" value="${escapeHtml(tbQuery)}" placeholder="全书 ${totalChaps||180} 章直搜：Black-Scholes、Gamma Scalping、Vanna、GEX、OFI、VPIN、Kyle、Almgren-Chriss、SVD、Barra…" aria-label="搜索经典教材章节">
      </div>
      <div class="lab-tabs">
        <button data-tbauth="ALL" aria-pressed="${tbAuth==='ALL'}">全部性质 ${totalBooks} 本</button>
        <button data-tbauth="official" aria-pressed="${tbAuth==='official'}">🎓 大学/MFE 官方教材 ${authCount('official')}</button>
        <button data-tbauth="institutional" aria-pressed="${tbAuth==='institutional'}">🏛️ 机构/面试标准 ${authCount('institutional')}</button>
        <button data-tbauth="practitioner" aria-pressed="${tbAuth==='practitioner'}">🔥 实战派名著（非官方） ${authCount('practitioner')}</button>
      </div>
      <div class="lab-tabs" style="margin-top:-6px">
        <button data-tbcat="全部" aria-pressed="${tbCategory==='全部'}">全部领域 ${totalBooks} 本</button>
        ${cats.map(c=>`<button data-tbcat="${escapeHtml(c)}" aria-pressed="${tbCategory===c}">${escapeHtml(c)} ${tbBooks.filter(b=>b.category===c).length}</button>`).join('')}
      </div>
    </section>
    ${term?`<section class="glass-card lab-box">
      <div class="lab-head"><h3>🔍 跨教材匹配章节（共 ${chapterHits.length} 章）</h3></div>
      <div class="classic-list">
        ${chapterHits.length?chapterHits.map(({book,chap,ci})=>`<div class="tb-search-hit">
          <div>
            <b>${escapeHtml(book.id)} · 第 ${chap.num} 章：${escapeHtml(chap.title)} ${tbState.done[chap.id]?'✓':''}</b>
            <span>${escapeHtml(book.title)} — ${escapeHtml(chap.oneLiner)}</span>
          </div>
          <button data-tb-open="${escapeHtml(book.id)}" data-tb-ochap="${ci}" class="quiz-draw-btn" style="flex:none">直达本章 →</button>
        </div>`).join(''):`<p>没有找到包含“${escapeHtml(tbQuery)}”的章节，试试换一个关键词。</p>`}
      </div>
    </section>`:''}
    <section class="glass-card lab-box">
      <div class="lab-head"><h3>全部经典教材书单（点击任意一本进入通俗精读）</h3></div>
      <div class="tb-grid">
        ${filteredBooks.map(b=>{
          const bTotal=(b.chapters||[]).length;
          const bDone=doneTbChapters(b);
          const nextUn=(b.chapters||[]).findIndex(c=>!tbState.done[c.id]);
          const startIdx=nextUn>=0?nextUn:0;
          return `<article class="tb-book-card ${bTotal>0 && bDone===bTotal?'is-complete':''}">
            <div class="tb-book-top">
              <span><b>${escapeHtml(b.id)}</b> · ${escapeHtml(b.category)}</span>
              <span class="fill-kind-chip">${escapeHtml(b.level)}</span>
            </div>
            <div style="display:flex;flex-wrap:wrap;gap:6px;align-items:center">
              ${b.authorityBadge?`<span class="tb-auth-chip tb-auth-${escapeHtml(b.authorityType||'official')}">${escapeHtml(b.authorityBadge)}</span>`:''}
              ${b.fullEdition||bTotal>=15?`<span class="tb-full-chip">⭐ 全书完整版 · ${bTotal} 章</span>`:''}
            </div>
            <h4>${escapeHtml(b.title)}</h4>
            <p class="tb-book-orig">${escapeHtml(b.originalTitle)}</p>
            <p class="tb-book-tagline">${escapeHtml(b.tagline)}</p>
            ${b.authorityNote?`<p class="tb-auth-note tb-auth-${escapeHtml(b.authorityType||'official')}">${escapeHtml(b.authorityNote)}</p>`:''}
            <p class="tb-book-who">适合：${escapeHtml(b.whoFor)}</p>
            <div class="tb-book-foot">
              <progress value="${bDone}" max="${Math.max(1,bTotal)}"></progress>
              <span>${bDone}/${bTotal} 章</span>
              <button data-tb-open="${escapeHtml(b.id)}" data-tb-ochap="${startIdx}" class="quiz-draw-btn">${bDone===0?'开始学':bDone===bTotal?'复习':'继续学'}</button>
            </div>
          </article>`;
        }).join('')}
      </div>
    </section>`;

    const inp=host.querySelector('#tbSearch');
    if(inp){
      inp.oninput=e=>{tbQuery=e.target.value;drawTextbooks()};
      if(keepFocus){inp.focus({preventScroll:true});if(selPos!==null)inp.setSelectionRange(selPos,selPos);}
    }
  }

  function initTextbooks(){
    drawTextbooks();
    const host=el('view-study-textbooks');
    if(!host)return;
    host.oninput=e=>{
      const cid=e.target?.dataset?.tbNote;
      if(!cid)return;
      tbState.notes[cid]=e.target.value;
      saveQuizState();
      const cnt=host.querySelector(`[data-tb-ncount="${cid}"]`);
      const len=e.target.value.trim().length;
      if(cnt)cnt.textContent=len?`已自动保存 · ${len} 字`:'费曼学习法：写下 2 句你自己的理解记得最牢';
    };
    host.onclick=e=>{
      const b=e.target.closest('button');
      if(!b)return;
      const data=b.dataset;
      if('tbauth' in data){tbAuth=data.tbauth;drawTextbooks();return}
      if('tbcat' in data){tbCategory=data.tbcat;drawTextbooks();return}
      if('tbBack' in data){tbActiveBook='';drawTextbooks();host.scrollIntoView({block:'start'});return}
      if('tbOpen' in data){
        tbActiveBook=data.tbOpen;
        tbActiveChap=+data.tbOchap||0;
        tbState.lastBook=tbActiveBook;
        tbState.lastChap=tbActiveChap;
        saveQuizState();
        drawTextbooks();
        host.scrollIntoView({block:'start'});
        return;
      }
      if('tbChap' in data){
        tbActiveChap=+data.tbChap||0;
        tbState.lastBook=tbActiveBook;
        tbState.lastChap=tbActiveChap;
        saveQuizState();
        drawTextbooks();
        host.scrollIntoView({block:'start'});
        return;
      }
      if('tbDone' in data){
        const cid=data.tbDone;
        if(tbState.done[cid])delete tbState.done[cid];
        else tbState.done[cid]=1;
        saveQuizState();
        drawTextbooks();
        return;
      }
      if('tbDoneNext' in data){
        tbState.done[data.tbDoneNext]=1;
        tbActiveChap=+data.nextChap||0;
        tbState.lastBook=tbActiveBook;
        tbState.lastChap=tbActiveChap;
        saveQuizState();
        drawTextbooks();
        host.scrollIntoView({block:'start'});
        return;
      }
      if('tbDoneBook' in data){
        tbState.done[data.tbDoneBook]=1;
        tbActiveBook=data.nextBook||'';
        tbActiveChap=0;
        tbState.lastBook=tbActiveBook;
        tbState.lastChap=0;
        saveQuizState();
        drawTextbooks();
        host.scrollIntoView({block:'start'});
        return;
      }
    };
  }

  function drawClassic333(host){
    const total=classicItems.length;
    const rightCount=classicItems.filter(x=>classicMarks[x.id]==='ok').length;
    const missCount=classicItems.filter(x=>classicMarks[x.id]==='miss').length;
    const doneCount=rightCount+missCount;
    const term=classicQuery.trim().toLowerCase();
    const idSet=classicRandomIds?new Set(classicRandomIds):null;

    let list=classicItems.filter(x=>{
      if(idSet && !idSet.has(x.id))return false;
      if(!idSet && classicChapter!=='ALL' && x.chapter!==classicChapter)return false;
      if(classicStatus==='unseen' && classicMarks[x.id])return false;
      if(classicStatus==='miss' && classicMarks[x.id]!=='miss')return false;
      if(classicStatus==='ok' && classicMarks[x.id]!=='ok')return false;
      if(term && !`${x.id} ${x.theme} ${x.question} ${x.answer} ${x.explanation}`.toLowerCase().includes(term))return false;
      return true;
    });
    if(idSet){
      const orderMap=new Map(classicRandomIds.map((id,idx)=>[id,idx]));
      list.sort((a,b)=>(orderMap.get(a.id)??0)-(orderMap.get(b.id)??0));
    }

    const activeCh=!idSet && classicChapter!=='ALL'?classicChapters.find(c=>c.id===classicChapter):null;
    const searchEl=host.querySelector('#classicSearch');
    const keepFocus=searchEl && document.activeElement===searchEl;
    const selPos=keepFocus?searchEl.selectionStart:null;

    host.innerHTML=`${modeSwitcherHtml()}<section class="glass-card lab-box">
      <div class="lab-head">
        <div>
          <h3>期货脑筋急转弯经典 333 题（18 辑专栏）</h3>
          <span class="quiz-subline">${classicLoaded?`共 ${total} 题 · 已翻卡 ${doneCount} · 想对了 ${rightCount} · 踩坑 ${missCount}`:'正在加载 333 题经典急转弯…'}</span>
        </div>
        <div class="quiz-banner-actions">
          <button data-classic-rand="100" class="quiz-draw-btn">🎲 随机抽 100 题</button>
          <button data-classic-rand="30">随机抽 30 题</button>
          ${classicRandomIds?`<button data-classic-all>返回全部 333 题</button>`:''}
        </div>
      </div>
      <progress value="${doneCount}" max="${Math.max(1,total)}"></progress>
      ${classicRandomIds?`<div class="quiz-exam-banner"><div><strong>🎲 翻卡随机抽考（${classicRandomIds.length} 题）</strong><span>先自己想答案，再点击展开核对并标记是否踩坑。</span></div><div class="quiz-banner-actions"><button data-classic-rand="${classicRandomIds.length}" class="quiz-draw-btn">🔄 换一批</button><button data-classic-all>退出抽考</button></div></div>`:''}
      <div class="classic-controls">
        <input id="classicSearch" type="search" value="${escapeHtml(classicQuery)}" placeholder="搜索 Q001、跳值、止损、双底、Delta、换月…" aria-label="搜索 333 题经典急转弯">
        <select id="classicChapterSel" aria-label="按辑/主题筛选" ${classicRandomIds?'disabled':''}>
          <option value="ALL">全部 18 辑（${total} 题）</option>
          ${classicChapters.map(c=>`<option value="${escapeHtml(c.id)}" ${c.id===classicChapter?'selected':''}>第 ${escapeHtml(c.id)} 辑 · ${escapeHtml(c.theme)}</option>`).join('')}
        </select>
        <button data-classic-toggle>${classicExpandAll?'收起全部答案':'展开全部答案'}</button>
      </div>
      <div class="lab-tabs">
        <button data-cstatus="ALL" aria-pressed="${classicStatus==='ALL'}">全部 ${classicRandomIds?classicRandomIds.length:total}</button>
        <button data-cstatus="unseen" aria-pressed="${classicStatus==='unseen'}">未练 ${total-doneCount}</button>
        <button data-cstatus="miss" aria-pressed="${classicStatus==='miss'}">踩坑收藏 ${missCount}</button>
        <button data-cstatus="ok" aria-pressed="${classicStatus==='ok'}">已想对 ${rightCount}</button>
      </div>
      ${activeCh?`<div class="classic-ch-intro"><b>${escapeHtml(activeCh.title)}</b><p>${escapeHtml(activeCh.excerpt)}</p></div>`:''}
      <div class="classic-list">
        ${list.length?list.map(x=>{
          const m=classicMarks[x.id]||'';
          return `<article class="classic-card ${m==='ok'?'is-ok':m==='miss'?'is-miss':''}">
            <div class="classic-meta"><span>${escapeHtml(x.id)} · 第 ${escapeHtml(x.chapter)} 辑 · ${escapeHtml(x.theme)}</span>${m==='ok'?'<em class="tag-ok">✓ 已想对</em>':m==='miss'?'<em class="tag-miss">× 踩坑</em>':''}</div>
            <h4>${escapeHtml(x.question)}</h4>
            <details ${classicExpandAll?'open':''}>
              <summary>展开答案与思路</summary>
              <div class="lab-formula"><b>答案：${escapeHtml(x.answer)}</b><p>${escapeHtml(x.explanation)}</p></div>
              <div class="classic-mark-row">
                <button data-cmark="ok" data-cid="${escapeHtml(x.id)}" aria-pressed="${m==='ok'}">✓ 我想对了</button>
                <button data-cmark="miss" data-cid="${escapeHtml(x.id)}" aria-pressed="${m==='miss'}">× 踩坑，加入复盘</button>
              </div>
            </details>
          </article>`;
        }).join(''):`<p>当前筛选下没有匹配的题目，试试清空关键词或切换筛选状态。</p>`}
      </div>
    </section>`;

    const inp=host.querySelector('#classicSearch');
    if(inp){
      inp.oninput=e=>{classicQuery=e.target.value;drawQuiz()};
      if(keepFocus){inp.focus({preventScroll:true});if(selPos!==null)inp.setSelectionRange(selPos,selPos);}
    }
    const sel=host.querySelector('#classicChapterSel');
    if(sel)sel.onchange=e=>{classicChapter=e.target.value;drawQuiz()};
  }

  function drawQuiz(){
    const host=el('view-study-quiz');
    if(!host)return;
    if(quizTab==='classic'){drawClassic333(host);return}
    if(quizTab==='fill'){drawFill100(host);return}
    if(quizTab==='essay'){drawEssay60(host);return}
    const labels=['A','B','C'];

    if(examMode && examIds.length>0){
      const validIds=examIds.filter(id=>id>=0 && id<allQuestions.length);
      if(validIds.length!==examIds.length){examIds=validIds;examPos=Math.min(examPos,Math.max(0,examIds.length-1));}
      const positions=examData();
      if(positions.length && !positions.includes(examPos))examPos=positions[0];
      const total=examIds.length;
      const answeredCount=examIds.reduce((n,_,p)=>n+(examDone(p)?1:0),0);
      const rightCount=examIds.reduce((n,_,p)=>n+(examCorrect(p)?1:0),0);
      const wrongCount=answeredCount-rightCount;
      const acc=answeredCount?Math.round(rightCount*100/answeredCount):0;
      const qid=positions.length?examIds[examPos]:null;
      const q=qid!==null?allQuestions[qid]:null;
      const answered=q?examDone(examPos):false;

      // 答满整套卷后汇总薄弱分类成绩单
      let summaryHtml='';
      if(answeredCount===total && total>0){
        const wrongByCat=new Map();
        examIds.forEach((id,p)=>{
          if(examDone(p)&&!examCorrect(p)&&allQuestions[id]){
            const c=allQuestions[id][0];
            wrongByCat.set(c,(wrongByCat.get(c)||0)+1);
          }
        });
        const weak=[...wrongByCat.entries()].sort((a,b)=>b[1]-a[1]).slice(0,3).map(([c,n])=>`${c}（错 ${n} 题）`).join('、');
        summaryHtml=`<div class="quiz-exam-summary">
          <h4>🏆 随机 ${total} 题套卷完成：答对 ${rightCount} / ${total}（正确率 ${acc}%）</h4>
          <p>${weak?`本套最容易踩坑的专题：<b>${escapeHtml(weak)}</b>，建议点下方「错题」逐题复盘。`:'全套零失误通关，风控与交易直觉已非常扎实！'}</p>
          <div class="lab-tabs" style="margin:8px 0 0">
            ${wrongCount?`<button data-exfilter="错题">复盘本套 ${wrongCount} 道错题</button>`:''}
            <button data-draw100 class="quiz-draw-btn">🎲 再抽一套新 100 题</button>
          </div>
        </div>`;
      }

      host.innerHTML=`${modeSwitcherHtml()}<section class="glass-card lab-box">
        <div class="quiz-exam-banner">
          <div>
            <strong>🎲 随机 ${total} 题模考模式</strong>
            <span>已答 ${answeredCount} / ${total} · 答对 ${rightCount}（正确率 ${acc}%）</span>
          </div>
          <div class="quiz-banner-actions">
            <button data-draw100 class="quiz-draw-btn">🔄 换一批 100 题</button>
            <button data-exit-exam>返回 ${allQuestions.length} 题全库</button>
          </div>
        </div>
        ${summaryHtml}
        <progress value="${answeredCount}" max="${total}"></progress>
        <div class="lab-tabs">
          <button data-exfilter="全部" aria-pressed="${examFilter==='全部'}">本套全部 ${total}</button>
          <button data-exfilter="未答" aria-pressed="${examFilter==='未答'}">未答 ${total-answeredCount}</button>
          <button data-exfilter="错题" aria-pressed="${examFilter==='错题'}">错题 ${wrongCount}</button>
        </div>
        ${q?`<div class="lab-question">
          <small>套卷第 ${examPos+1} / ${total} 题（题库 #${qid+1}）　·　${escapeHtml(q[0])}</small>
          <h4>${escapeHtml(q[1])}</h4>
          ${q.slice(2,5).map((s,j)=>`<button data-select="${j}" ${answered?'disabled':''} class="${answered && j===+q[5]?'right':examChoices[examPos]===j?'wrong':''}">${labels[j]}　${escapeHtml(s)}${examChoices[examPos]===j?'　· 你的选择':''}</button>`).join('')}
          <div role="status">${answered?`<div class="lab-formula"><b>${examCorrect(examPos)?'答对了':'再想一步'}　·　答案 ${labels[+q[5]]}</b><p>${escapeHtml(q[6])}</p></div>`:''}</div>
        </div>
        <div class="lab-head">
          <button data-step="-1" ${positions.length<2?'disabled':''}>← 上一题</button>
          ${answered?'<button data-retry>重做本题</button>':''}
          <button data-step="1" ${positions.length<2?'disabled':''}>下一题 →</button>
        </div>`
        :`<p>${examFilter==='错题'?'本套目前没有错题，干得漂亮！':'本套所有题目均已作答完成。'}可切换「本套全部」复查，或再抽一套新 100 题。</p>`}
      </section>
      <section class="glass-card lab-box">
        <div class="lab-head"><h3>套卷答题卡（${total} 题）</h3><button onclick="switchStudyView('math')">复习交易数学 →</button></div>
        <div class="lab-tabs quiz-grid">${positions.map(p=>`<button data-expos="${p}" class="${examCorrect(p)?'right':examDone(p)?'wrong':''}" aria-current="${p===examPos}">${p+1}${examCorrect(p)?' ✓':examDone(p)?' ×':''}</button>`).join('')}</div>
        <p id="quizSave">本套 100 题进度及全库做题记录均自动保存在当前浏览器。</p>
      </section>`;
      return;
    }

    // === 1000 题全库模式 ===
    const ids=quizData();
    const total=Object.keys(choices).filter(k=>+k<allQuestions.length).length;
    const right=allQuestions.reduce((n,_,idx)=>n+(correct(idx)?1:0),0);
    const wrong=total-right;
    if(ids.length && !ids.includes(index))index=ids[0];
    const i=index, q=ids.length?allQuestions[i]:null, answered=q?done(i):false;

    // 底部选题网格分页（每页 100 题，避免 1000 个按钮撑爆页面）
    const GRID_SIZE=100;
    const totalGridPages=Math.max(1,Math.ceil(ids.length/GRID_SIZE));
    const currentPosInIds=ids.indexOf(i);
    if(currentPosInIds>=0){
      const expectedPage=Math.floor(currentPosInIds/GRID_SIZE);
      if(gridPage>=totalGridPages)gridPage=expectedPage;
    } else if(gridPage>=totalGridPages){
      gridPage=0;
    }
    const pageStart=gridPage*GRID_SIZE;
    const pageIds=ids.slice(pageStart,pageStart+GRID_SIZE);

    const cats=[...new Set(allQuestions.map(x=>x[0]))];
    const catCount=c=>allQuestions.reduce((n,x)=>n+(x[0]===c?1:0),0);

    host.innerHTML=`${modeSwitcherHtml()}<section class="glass-card lab-box">
      <div class="lab-head">
        <div>
          <h3>先选答案，再看拆解</h3>
          <span class="quiz-subline">题库共 ${allQuestions.length} 题 · 已答 ${total} · 答对 ${right}${total?`（正确率 ${Math.round(right*100/total)}%）`:''}</span>
        </div>
        <div class="quiz-banner-actions">
          <button data-draw100 class="quiz-draw-btn">🎲 随机抽 100 题</button>
          ${examIds.length?`<button data-resume-exam>继续上次 100 题</button>`:''}
        </div>
      </div>
      <progress value="${total}" max="${allQuestions.length}"></progress>
      <div class="lab-tabs">
        <button data-filter="全部" aria-pressed="${filter==='全部'}">全部 ${allQuestions.length}</button>
        <button data-filter="未做" aria-pressed="${filter==='未做'}">未做 ${allQuestions.length-total}</button>
        <button data-filter="错题" aria-pressed="${filter==='错题'}">错题 ${wrong}</button>
        ${cats.map(t=>`<button data-filter="${escapeHtml(t)}" aria-pressed="${t===filter}">${escapeHtml(t)} ${catCount(t)}</button>`).join('')}
      </div>
      ${q?`<div class="lab-question">
        <small>第 ${i+1} / ${allQuestions.length} 题　·　${escapeHtml(q[0])}</small>
        <h4>${escapeHtml(q[1])}</h4>
        ${q.slice(2,5).map((s,j)=>`<button data-select="${j}" ${answered?'disabled':''} class="${answered && j===+q[5]?'right':choices[i]===j?'wrong':''}">${labels[j]}　${escapeHtml(s)}${choices[i]===j?'　· 你的选择':''}</button>`).join('')}
        <div role="status">${answered?`<div class="lab-formula"><b>${correct(i)?'答对了':'再想一步'}　·　答案 ${labels[+q[5]]}</b><p>${escapeHtml(q[6])}</p></div>`:''}</div>
      </div>
      <div class="lab-head">
        <button data-step="-1" ${ids.length<2?'disabled':''}>← 上一题</button>
        <div class="quiz-banner-actions">
          ${answered?'<button data-retry>重做本题</button>':''}
          <button data-rand-one ${ids.length<2?'disabled':''}>随机来一题</button>
        </div>
        <button data-step="1" ${ids.length<2?'disabled':''}>下一题 →</button>
      </div>`
      :`<p>${filter==='错题'?'目前没有错题。选择「全部」或点「随机抽 100 题」继续练习。':'当前筛选下暂无未做题目，可切换「全部」或「随机抽 100 题」。'}</p>`}
    </section>
    <section class="glass-card lab-box">
      <div class="lab-head">
        <h3>选题（共 ${ids.length} 题${totalGridPages>1?` · 当前 ${pageStart+1}–${Math.min(pageStart+GRID_SIZE,ids.length)}`:''}）</h3>
        <button onclick="switchStudyView('math')">复习交易数学 →</button>
      </div>
      ${totalGridPages>1?`<div class="lab-tabs quiz-grid-pages">${Array.from({length:totalGridPages},(_,pg)=>{
        const s=pg*GRID_SIZE+1, e=Math.min((pg+1)*GRID_SIZE,ids.length);
        return `<button data-gpage="${pg}" aria-pressed="${pg===gridPage}">${s}–${e}</button>`;
      }).join('')}</div>`:''}
      <div class="lab-tabs quiz-grid">${pageIds.map(j=>`<button data-index="${j}" class="${correct(j)?'right':done(j)?'wrong':''}" aria-current="${j===i}">${j+1}${correct(j)?' ✓':done(j)?' ×':''}</button>`).join('')}</div>
      <p id="quizSave">练习进度只保存在当前浏览器${quizLoaded?'（1000 题完整题库已就绪）':'（正在加载完整题库…）'}。</p>
    </section>`;
  }

  function updateStudyBadges(){
    const badge=document.getElementById('studyCountBadge');
    if(!badge || typeof activeStudyView==='undefined')return;
    if(activeStudyView==='quiz')badge.innerText=(allQuestions.length+classicItems.length+fillItems.length+essayItems.length)+' 题';
    else if(activeStudyView==='wallstreet')badge.innerText=wsItems.length+' 题';
    else if(activeStudyView==='textbooks')badge.innerText=(tbBooks.length||12)+' 本 · '+(totalTbChapters()||180)+' 章';
  }

  async function loadFullQuizBank(){
    try{
      const [res1,res2,res3,res4,res5,res6]=await Promise.all([
        fetch('./data/quiz-1000.json?v=20261223v1').catch(()=>null),
        fetch('./data/quiz-333.json?v=20261223v1').catch(()=>null),
        fetch('./data/quiz-fill-100.json?v=20261224v1').catch(()=>null),
        fetch('./data/quiz-essay-60.json?v=20261224v1').catch(()=>null),
        fetch('./data/wallstreet-100.json?v=20261224v2').catch(()=>null),
        fetch('./data/textbooks-12.json?v=20261224v5').catch(()=>null)
      ]);
      let quizUpdated=false;
      let wsUpdated=false;
      let tbUpdated=false;
      if(res1 && res1.ok){
        const bank=await res1.json();
        if(Array.isArray(bank) && bank.length>=allQuestions.length){
          allQuestions=bank;
          quizLoaded=true;
          if(index>=allQuestions.length)index=0;
          quizUpdated=true;
        }
      }
      if(res2 && res2.ok){
        const cdata=await res2.json();
        if(cdata && Array.isArray(cdata.items)){
          classicChapters=Array.isArray(cdata.chapters)?cdata.chapters:[];
          classicItems=cdata.items;
          classicLoaded=true;
          quizUpdated=true;
        }
      }
      if(res3 && res3.ok){
        const fdata=await res3.json();
        if(Array.isArray(fdata) && fdata.length){
          fillItems=fdata;
          fillLoaded=true;
          quizUpdated=true;
        }
      }
      if(res4 && res4.ok){
        const edata=await res4.json();
        if(Array.isArray(edata) && edata.length){
          essayItems=edata;
          essayLoaded=true;
          quizUpdated=true;
        }
      }
      if(res5 && res5.ok){
        const wdata=await res5.json();
        if(Array.isArray(wdata) && wdata.length){
          wsItems=wdata;
          wsLoaded=true;
          wsUpdated=true;
          quizUpdated=true;
        }
      }
      if(res6 && res6.ok){
        const tdata=await res6.json();
        if(Array.isArray(tdata) && tdata.length){
          tbBooks=tdata;
          tbLoaded=true;
          // 支持 URL 参数 ?book=B01 直达指定教材
          try{
            const qp=new URLSearchParams(location.search||'');
            const reqBook=qp.get('book');
            if(reqBook && !tbActiveBook && tbBooks.some(b=>b.id===reqBook)){
              tbActiveBook=reqBook;
              tbActiveChap=Math.max(0,+(qp.get('chap')||1)-1);
            }
          }catch{}
          tbUpdated=true;
        }
      }
      if(quizUpdated)drawQuiz();
      if(wsUpdated)drawWallstreet();
      if(tbUpdated)drawTextbooks();
      if(quizUpdated || wsUpdated || tbUpdated)updateStudyBadges();
    }catch{}
  }

  function submitFillAnswer(id, rawValue){
    const item=fillItems.find(x=>x.id===id);
    if(!item)return;
    const trimmed=String(rawValue??'').trim();
    if(!trimmed)return;
    const ok=gradeFill(item,trimmed);
    fillState[id]={input:trimmed,status:ok?'ok':'wrong'};
    saveQuizState();
    drawQuiz();
  }

  function initQuiz(){
    index=allQuestions.findIndex((_,i)=>!done(i));
    if(index<0)index=0;
    drawQuiz();
    loadFullQuizBank();
    const host=el('view-study-quiz');
    host.onkeydown=e=>{
      if(e.key==='Enter' && e.target && e.target.dataset && e.target.dataset.fillInput){
        e.preventDefault();
        submitFillAnswer(e.target.dataset.fillInput, e.target.value);
      }
    };
    host.oninput=e=>{
      const id=e.target?.dataset?.essayInput;
      if(!id)return;
      if(!essayState[id])essayState[id]={text:'',checks:[],status:''};
      essayState[id].text=e.target.value;
      saveQuizState();
      const cntEl=host.querySelector(`[data-essay-count="${id}"]`);
      const len=e.target.value.trim().length;
      if(cntEl)cntEl.textContent=len?`已自动保存 · ${len} 字`:'尚未作答（建议先写 3–5 条要点再看参考）';
    };
    host.onchange=e=>{
      const id=e.target?.dataset?.essayCheck;
      if(!id)return;
      const idx=+e.target.dataset.chkIdx;
      if(!essayState[id])essayState[id]={text:'',checks:[],status:''};
      if(!Array.isArray(essayState[id].checks))essayState[id].checks=[];
      essayState[id].checks[idx]=!!e.target.checked;
      saveQuizState();
      const lbl=e.target.closest('label');
      if(lbl)lbl.classList.toggle('checked',!!e.target.checked);
      const item=essayItems.find(x=>x.id===id);
      const totalChk=Array.isArray(item?.checklist)?item.checklist.length:4;
      const checkedCount=essayState[id].checks.filter(Boolean).length;
      const sumEl=host.querySelector(`[data-essay-sum="${id}"]`);
      if(sumEl)sumEl.textContent=`展开参考实战思路与自评要点（已勾 ${checkedCount} / ${totalChk} 项）`;
    };
    host.onclick=e=>{
      const b=e.target.closest('button');
      if(!b)return;
      const data=b.dataset;
      if('qtab' in data){quizTab=data.qtab;drawQuiz();return}
      // 经典 333 翻卡
      if('classicRand' in data){drawClassicRandom(+data.classicRand||100);return}
      if('classicAll' in data){classicRandomIds=null;drawQuiz();return}
      if('classicToggle' in data){classicExpandAll=!classicExpandAll;drawQuiz();return}
      if('cstatus' in data){classicStatus=data.cstatus;drawQuiz();return}
      if('cmark' in data && data.cid){
        classicMarks[data.cid]=classicMarks[data.cid]===data.cmark?'':data.cmark;
        if(!classicMarks[data.cid])delete classicMarks[data.cid];
        saveQuizState();
        drawQuiz();
        return;
      }
      // 100 填空速算
      if('fillRand' in data){drawFillRandom(+data.fillRand||20);return}
      if('fillAll' in data){fillRandomIds=null;fillPage=0;drawQuiz();return}
      if('ftopic' in data){fillTopic=data.ftopic;fillRandomIds=null;fillPage=0;drawQuiz();return}
      if('fstatus' in data){fillStatus=data.fstatus;fillPage=0;drawQuiz();return}
      if('fpage' in data){fillPage=+data.fpage;drawQuiz();host.scrollIntoView({block:'start'});return}
      if('fillSubmit' in data){
        const inp=b.closest('.classic-card')?.querySelector('input[data-fill-input]');
        submitFillAnswer(data.fillSubmit, inp?inp.value:'');
        return;
      }
      if('fillReveal' in data){
        const inp=b.closest('.classic-card')?.querySelector('input[data-fill-input]');
        fillState[data.fillReveal]={input:inp?inp.value.trim():'',status:'reveal'};
        saveQuizState();
        drawQuiz();
        return;
      }
      if('fillRetry' in data){
        delete fillState[data.fillRetry];
        saveQuizState();
        drawQuiz();
        return;
      }
      // 60 实战主观题
      if('essayRand' in data){drawEssayRandom(+data.essayRand||10);return}
      if('essayAll' in data){essayRandomIds=null;essayPage=0;drawQuiz();return}
      if('etopic' in data){essayTopic=data.etopic;essayRandomIds=null;essayPage=0;drawQuiz();return}
      if('estatus' in data){essayStatus=data.estatus;essayPage=0;drawQuiz();return}
      if('epage' in data){essayPage=+data.epage;drawQuiz();host.scrollIntoView({block:'start'});return}
      if('eclear' in data){
        if(!essayState[data.eclear])essayState[data.eclear]={text:'',checks:[],status:''};
        essayState[data.eclear].text='';
        saveQuizState();
        drawQuiz();
        return;
      }
      if('emark' in data && data.eid){
        essayOpenIds.add(data.eid);
        if(!essayState[data.eid])essayState[data.eid]={text:'',checks:[],status:''};
        essayState[data.eid].status=essayState[data.eid].status===data.emark?'':data.emark;
        saveQuizState();
        drawQuiz();
        return;
      }
      if('draw100' in data){quizTab='mcq';drawRandom100(100);return}
      if('exitExam' in data){examMode=false;saveQuizState();drawQuiz();return}
      if('resumeExam' in data && examIds.length){examMode=true;saveQuizState();drawQuiz();return}

      if(examMode && examIds.length>0){
        const positions=examData();
        if('exfilter' in data){examFilter=data.exfilter;const next=examData();examPos=next.find(p=>!examDone(p))??next[0]??0}
        else if('expos' in data){examPos=+data.expos}
        else if('step' in data && positions.length){examPos=positions[(positions.indexOf(examPos)+ +data.step+positions.length)%positions.length]}
        else if('select' in data && !examDone(examPos)){
          const ans=+data.select;
          examChoices[examPos]=ans;
          const qid=examIds[examPos];
          if(qid!==undefined)choices[qid]=ans;
        }
        else if('retry' in data){delete examChoices[examPos];if(examFilter==='错题')examFilter='全部'}
        else return;
        saveQuizState();
        drawQuiz();
        if('expos' in data || 'step' in data)el('view-study-quiz').scrollIntoView({block:'start'});
        return;
      }

      const ids=quizData();
      if('filter' in data){
        filter=data.filter;
        const nextIds=quizData();
        index=nextIds.find(i=>!done(i))??nextIds[0]??0;
        gridPage=0;
      }
      else if('gpage' in data){gridPage=+data.gpage;drawQuiz();return}
      else if('index' in data){index=+data.index;gridPage=Math.floor(Math.max(0,ids.indexOf(index))/100)}
      else if('step' in data && ids.length){
        index=ids[(ids.indexOf(index)+ +data.step+ids.length)%ids.length];
        gridPage=Math.floor(Math.max(0,ids.indexOf(index))/100);
      }
      else if('randOne' in data && ids.length>1){
        const pool=ids.filter(id=>id!==index && !done(id));
        const pickFrom=pool.length?pool:ids.filter(id=>id!==index);
        index=pickFrom[Math.floor(Math.random()*pickFrom.length)];
        gridPage=Math.floor(Math.max(0,ids.indexOf(index))/100);
      }
      else if('select' in data && !done(index)){choices[index]=+data.select}
      else if('retry' in data){delete choices[index];if(filter==='错题')filter='全部'}
      else return;
      saveQuizState();
      drawQuiz();
      if('index' in data || 'step' in data || 'randOne' in data)el('view-study-quiz').scrollIntoView({block:'start'});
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
    initWallstreet();
    initTextbooks();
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
    if(!['quiz','wallstreet','textbooks','math','champions','papers','notes','arsenal','factors','bookshelf','backtests','thoughts','announcements'].includes(hash))return;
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
  return {init,renderDirectory,route,openPaper,drawRandom100,gradeFill,contract:symbol=>contracts[symbol],lessonCount:lessons.length,get questionCount(){return allQuestions.length+classicItems.length+fillItems.length+essayItems.length},get wallstreetCount(){return wsItems.length},get textbookCount(){return tbBooks.length},get textbookSummary(){return (tbBooks.length||12)+' 本 · '+(totalTbChapters()||180)+' 章'}};
})();
