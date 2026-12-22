const Factors = (() => {
  const rows=[
    {"id": "time-series-momentum", "group": "期货溢价", "name": "时间序列动量", "en": "Time Series Momentum · TSMOM", "market": "多资产期货", "period": "月度", "idea": "先跟自己比。过去一年涨过的合约，未来一段时间还会沿原方向走吗？", "formula": "把近 12 个月逐月换仓的超额收益复合起来，按正负分组。各市场再按事前波动率调到接近的风险。", "example": "前 6 个月涨 10%，后 6 个月跌 2%，全年为 1.10 × 0.98 − 1 = 7.8%，仍归入上行组。", "evidence": "58 个期货和远期合约的历史研究发现趋势延续。信息被逐步消化是一种可能解释。急转弯时方向更新慢，震荡期可能连续止损。", "test": "按月固定判断日，比较下一月顺势和一直持有的净收益。单看 NQ 五分钟回踩，需要另做独立试验。", "links": [["时间序列动量", "https://www.aqr.com/Insights/Research/Journal-Article/Time-Series-Momentum"]], "strategy": {"id": "vwap-pullback", "title": "上升趋势首次回踩 VWAP"}},
    {"id": "cross-sectional-momentum", "group": "期货溢价", "name": "横截面动量", "en": "Cross-sectional Momentum · XSMOM", "market": "商品期货", "period": "月度", "idea": "在同一批品种中找强者和弱者。赚的是两组的表现差。", "formula": "用统一的换月规则，按过去 12 个月累计超额收益排序，比较前后各 20% 的等权组合。", "example": "下一月强组跌 1%，弱组跌 4%，等名义多强空弱的收益差仍为 +3 个百分点，尚未扣费。", "evidence": "商品期货有历史动量证据。强者可能持续受供给短缺推动，也可能只是集中押中了同一个能源板块。", "test": "分别做全市场和板块内排名。去掉贡献最大的品种，再看收益差和换手成本。", "links": [["商品期货动量", "https://www.sciencedirect.com/science/article/pii/S037842660700026X"]]},
    {"id": "carry", "group": "期货溢价", "name": "期限结构与展期收益", "en": "Carry · Roll Yield", "market": "商品期货", "period": "周至月", "idea": "今天的近月贵还是远月贵？当曲线形状稳定时，远月越接近到期，价格可能向近端靠拢。", "formula": "正价格下用 ln（近月价 ÷ 远月价）× 365 ÷ 两到期日相隔天数，作为年化斜率。", "example": "近月 101，远月 100，相隔 60 天，约为 +6.05%。这是年化对数斜率，换月当天没有这笔钱入账。", "evidence": "历史研究比较高、低 Carry 组合。库存紧张可能抬高近月，但现货急跌足以抵消曲线收益。负价格和临近交割的挤仓会破坏这个算法。", "test": "取同一时刻的两个真实合约。固定换仓日，把按日盯市的损益和成交摩擦分开记录，不能把斜率再次加进总收益。", "links": [["Carry", "https://www.sciencedirect.com/science/article/pii/S0304405X17302908"], ["库存与期货溢价", "https://www.nber.org/papers/w13249"]]},
    {"id": "basis-momentum", "group": "期货溢价", "name": "基差动量", "en": "Basis Momentum · BM", "market": "商品期货", "period": "月度", "idea": "近月这段时间跑得比次近月快吗？它刻画曲线在变陡还是变平。", "formula": "分别滚动持有第一和第二近月，计算过去 12 个月各自的累计超额收益，再用前者减后者。", "example": "第一近月组合涨 9%，第二近月涨 5%，差为 +4 个百分点。两者都上涨，也可以有明显差距。", "evidence": "研究发现两段合约的相对强弱与后续收益有关。不同回看长度可能反映供需或波动风险，不能直接理解成买近卖远必赚。", "test": "把品种按差值排序，固定下月持有的合约。对照只看今日曲线的排名，检查新信息来自哪一段。", "links": [["基差动量", "https://onlinelibrary.wiley.com/doi/10.1111/jofi.12738"], ["回看窗口的影响", "https://www.sciencedirect.com/science/article/pii/S1544612321000787"]]},
    {"id": "momentum-term-structure", "group": "期货溢价", "name": "动量与期限结构双重排序", "en": "Momentum × Term Structure", "market": "商品期货", "period": "月度", "idea": "既要走势强，也要近端偏紧。检验两条线索合在一起能否避开一部分假趋势。", "formula": "先按过去收益分三组，再在各组按近远月斜率排序，比较强势且近贵与弱势且远贵的组合。", "example": "甲涨 8%，近月 102、远月 100。乙涨 9%，近月 98、远月 100。两者同属强组时，甲的曲线分更高。", "evidence": "论文检验过双重排序。库存变化可以同时推动价格和曲线，两个条件一致也可能只对应同一种风险。", "test": "同时跑只用动量、只用斜率、两者都用三组，固定总风险。若组合只剩一两个品种，另报集中度。", "links": [["动量与期限结构", "https://www.sciencedirect.com/science/article/abs/pii/S0378426610001354"]]},
    {"id": "value", "group": "期货溢价", "name": "长期价值与反转", "en": "Value · Long-term Reversal", "market": "商品现货与期货", "period": "多年观察", "idea": "价格和五年前相比便宜了多少？缓慢的供需调整可能带来多年尺度的回归。", "formula": "用过去五年现货累计涨幅的相反数作简化价值分数。按同品级、同币种的可比价格计算。", "example": "现货从 100 跌至 70，涨幅 −30%，价值分为 +30%。回到 100 仍需上涨约 42.9%。", "evidence": "跨资产价值研究采用不同估值口径。商品遇到技术替代、开采成本突变，旧价可能长期失去意义。", "test": "比较高低分组未来一年的真实期货收益，计入展期。别把复权主连的历史点位当成当年现货价。", "links": [["价值与动量", "https://www.aqr.com/insights/research/journal-article/value-and-momentum-everywhere"], ["价值度量 · PDF", "https://www.aqr.com/-/media/AQR/Documents/Insights/Journal-Article/JOIM-Investing-With-Style.pdf#page=10"]]},
    {"id": "inventory-scarcity", "group": "期货溢价", "name": "库存稀缺度", "en": "Inventory Scarcity", "market": "可储存商品", "period": "周至月", "idea": "库存少时，能马上拿到实物可能更值钱。看库存可以帮助解释近月为什么偏贵。", "formula": "用（历年同周库存中位数 − 最新已公布库存）÷ 同周中位数，正数代表偏紧。", "example": "同周中位数 500 万桶，本周已公布 400 万桶，稀缺度为 20%。", "evidence": "31 种商品的研究发现库存和便利收益呈非线性关系。仓单覆盖范围改变、进口在途或库存已被预期，都会改变价格反应。", "test": "只使用当时可见的初值。在曲线斜率相近的品种中，再比较库存偏紧与正常组的下月净收益。", "links": [["库存与期货溢价", "https://www.nber.org/papers/w13249"]]},
    {"id": "open-interest-growth", "group": "期货溢价", "name": "总持仓增长", "en": "Open Interest Growth · OI", "market": "商品组合", "period": "月度", "idea": "看整个市场有多少头寸留下来。单个合约增仓时，多空双方都增加了合约。", "formula": "先按品种汇总各到期月的未平仓量，计算月变化率，再对一篮子品种取平均。", "example": "近月从 80 降到 50 万手，远月从 20 增到 55 万手，合计从 100 到 105 万手，增长 5%。", "evidence": "研究在商品市场总体持仓变化中发现预测信息。套保需求可能先于价格出现，单看近月增减很容易把换月当成方向。", "test": "比较高、低增长月份之后商品组合的收益。按实际数据发布时间滞后使用，同时对照过去涨跌幅。", "links": [["未平仓量研究", "https://www.nber.org/papers/w16712"]]},
    {"id": "skewness", "group": "期货溢价", "name": "收益偏度", "en": "Skewness", "market": "商品期货", "period": "月度", "idea": "有的品种经常小涨，偶尔暴跌。承担这种左尾风险，历史上可能得到补偿。", "formula": "将过去一年日收益逐个减均值、除以同一窗口的总体标准差，再取三次方的平均。波动为零时不计算。", "example": "标准化后某一天是 −3，它对求和贡献 −27。一个大跌日可以抵消 27 个 +1 的贡献。", "evidence": "商品研究报告低偏度组相对高偏度组有历史收益。恰恰因为可能遇到大跌，平均收益不能代表持有体验。", "test": "同时列出最差五天、最大回撤和移去最大异常值后的排名。若只靠一次异常报价，先核查原始数据。", "links": [["商品收益偏度", "https://www.sciencedirect.com/science/article/abs/pii/S0378426617301504"]]},
    {"id": "betting-against-beta", "group": "期货溢价", "name": "低贝塔效应", "en": "Betting Against Beta · BAB", "market": "多资产组合", "period": "月度", "idea": "高敏感资产可能被偏爱。想比较风险调整后的收益，需要先把两组对市场的敏感度拉齐。", "formula": "贝塔 = 资产与基准的收益协方差 ÷ 基准收益方差。研究组合分别按各组贝塔的倒数缩放正贝塔敞口。", "example": "低组 β 为 0.8，高组为 1.2，按 1.25 和约 0.83 倍名义敞口比较，两边市场敏感度都约为 1。", "evidence": "跨市场研究包含期货。融资约束是一种解释。估计误差和突发相关性变化会使原本抵消的敞口突然同向。", "test": "先做纸面组合，加入融资和保证金约束。排除接近零的贝塔，再看相对收益能否覆盖成本。", "links": [["低贝塔组合", "https://www.aqr.com/insights/research/journal-article/betting-against-beta"]]},
    {"id": "hedging-pressure", "group": "需复核", "name": "商业套保压力", "en": "Hedging Pressure · COT", "market": "商品期货", "period": "周至月", "idea": "生产商愿意付出多少代价来转走跌价风险？商业净空较大时，另一边可能要求风险补偿。", "formula": "固定使用 CFTC 传统期货报告，用（商业空头 − 商业多头）÷ 总未平仓量。", "example": "商业空头 60 万、多头 35 万，总持仓 100 万，压力为 +25%。这只表示净头寸占比。", "evidence": "部分研究发现自身和相关品种的套保压力有解释力，也有库存研究不支持这一解释。商业账户并不等于看准方向的资金。", "test": "以实际公布后可交易时间为起点，不能从报告持仓日提前下单。控制库存与动量后，再看信息是否重复。", "links": [["套保压力 · PDF", "https://pure.uvt.nl/ws/files/377514/nijman_hedging.pdf#page=1"], ["库存与期货溢价", "https://www.nber.org/papers/w13249"], ["CFTC 持仓分类", "https://www.cftc.gov/MarketReports/CommitmentsofTraders/AbouttheCOTReports/index.htm"]]},
    {"id": "calendar-seasonality", "group": "需复核", "name": "日历季节性", "en": "Calendar Seasonality", "market": "商品期货", "period": "月度", "idea": "某个月是否反复偏强？收获、供暖和库存周期都可能留下痕迹。", "formula": "每次只取此前十年同一月份的可交易合约收益，求均值并记录正收益次数。", "example": "十个三月中七次赚 1%，三次亏 3%，虽然胜率 70%，平均每次仍亏 0.2%。", "evidence": "有跨市场季节性研究，另一项商品滚动检验中，扣费和避开交割后，等权基准整体表现更好。", "test": "保留最后几年完全不参与选月。把试过的所有月份都列出来，检查去掉最赚钱的一年后是否还有差异。", "links": [["跨市场季节性", "https://www.nber.org/papers/w20815"], ["商品季节性检验", "https://arxiv.org/abs/2609.12227v1"]], "paper": "paper-2026-09-10-2609_12227"},
    {"id": "illiquidity", "group": "需复核", "name": "非流动性溢价", "en": "Illiquidity · Amihud Proxy", "market": "商品期货", "period": "月度", "idea": "交易不方便的品种，持有人可能要求更高补偿。能否拿到，取决于进出时损失多少。", "formula": "逐日用绝对收益率除以当天以百万美元计的名义成交额，取月平均。没有成交时单列，不能填零。", "example": "两者都动 1%，甲成交 100 百万美元、乙成交 20 百万美元，乙的冲击代理值是甲的 5 倍。", "evidence": "商品定价研究讨论流动性溢价。这里是简化代理，行情剧烈也会让它升高。账面差异很容易被点差吃掉。", "test": "按实际手数查盘口可成交均价。将原本的信号收益减去两边的实际摩擦，并计入不能成交的情况。", "links": [["流动性与定价", "https://www.tandfonline.com/doi/full/10.1080/14697688.2017.1312506"], ["CME 流动性方法", "https://www.cmegroup.com/education/articles-and-reports/understanding-the-cme-liquidity-tool-methodology"]]},
    {"id": "intraday-momentum", "group": "需复核", "name": "首尾半小时动量", "en": "Intraday Momentum", "market": "美股 ETF 与股指", "period": "日内", "idea": "早盘信息会不会到尾盘还没消化完？先把隔夜那段算对。", "formula": "美东 10:00 价格 ÷ 前日 16:00 收盘价 − 1，用来分组观察 15:30 至 16:00 的收益。", "example": "昨收 100，今开 102，10:00 报 101。研究口径是 +1%，只看开盘后却约为 −0.98%。", "evidence": "历史 SPY 样本存在首尾关联。ETF 和 ES 的交易时段、分红、基差都有区别，早盘正收益也不意味着全天做多有利。", "test": "用同一合约和美东时钟重做 ES，剔除半日市或单列。比较尾盘半小时与其他半小时的净收益差。", "links": [["日内动量", "https://www.sciencedirect.com/science/article/pii/S0304405X18301351"], ["MNQ 扣费检验", "https://arxiv.org/abs/2605.04004v3"]], "paper": "paper-2026-05-05-2605_04004", "strategy": {"id": "gap-return", "title": "高开失守，先看缺口中点"}},
    {"id": "relative-volume", "group": "盘中观察", "name": "相对成交量", "en": "Relative Volume · RVOL", "market": "ES / NQ / GC", "period": "日内", "idea": "今天的量比平时这个点大多少？用相同时段比较，开盘天然放量才不会被当成异常。", "formula": "当前完整五分钟成交量 ÷ 过去 20 个交易日相同五分钟成交量的中位数。", "example": "09:35 到 09:40 成交 1.8 万手，同时间通常 1.2 万手，RVOL 为 1.5 倍。", "evidence": "放量说明参与增加，追单和止损都会放量。MNQ 研究中，跳空、涨跌和量能同时异常也没给出稳定的方向规则。", "test": "只看同一种开盘突破，将 RVOL 分档，比较回踩守住的比例和扣费后的盈亏。换月日单列。", "links": [["开盘量价研究", "https://arxiv.org/abs/2605.11423v3"]], "paper": "paper-2026-05-12-2605_11423", "strategy": {"id": "opening-retest", "title": "开盘区间突破后回踩"}},
    {"id": "vwap-distance", "group": "盘中观察", "name": "成交均价偏离", "en": "VWAP Distance", "market": "ES / NQ / GC", "period": "日内", "idea": "当前价格离今天主要成交成本有多远？结合均价斜率区分趋势回踩和横盘来回穿越。", "formula": "VWAP = 累计成交价乘成交量之和 ÷ 累计成交量。偏离跳数 =（最新价 − VWAP）÷ 最小跳动。", "example": "ES 在 6000 成交 3 手，6002 成交 1 手，均价 6000.50。最新价 6002，比均价高 6 跳。", "evidence": "VWAP 是成本参照。均价起算点会改变结果，持续单边时偏离可以扩大。相关资料说明均价计算和偏离风险，未验证回踩会赚钱。", "test": "同一交易时段内，对比第一次和第三次触线后的表现。每次用当时累计量，严禁用收盘时的均价。", "links": [["CME 均价示例", "https://www.cmegroup.com/education/courses/introduction-to-equity-index-products/understanding-equity-index-daily-and-final-settlement"], ["ATR 与极端风险", "https://doi.org/10.2139/ssrn.7558660"]], "paper": "paper-2026-10-05-10-2139-ssrn-7558660", "strategy": {"id": "vwap-pullback", "title": "上升趋势首次回踩 VWAP"}},
    {"id": "trade-delta", "group": "盘中观察", "name": "主动成交差", "en": "Trade Delta · CVD", "market": "ES / NQ / GC", "period": "逐笔", "idea": "主动买方付出多少成交量，实际换回几跳上涨？用成交量和价格推进互相核对。", "formula": "单段 Delta = 主动买量 − 主动卖量。固定起算时间累加各段 Delta，得到累计成交差 CVD。", "example": "第一分钟买 900 手、卖 600 手，差 +300。下一分钟差 −100，两分钟累计为 +200 手。", "evidence": "主动买盘可能被被动卖单吸收。拆单方式会改变按笔数和大单阈值筛选的结果，只有总量时不能猜主动方。", "test": "对照前高附近同样为正 Delta 的样本，分为能和不能继续抬价两组。比较之后 60 秒可成交净位移。", "links": [["ES 逐笔成交口径", "https://doi.org/10.2139/ssrn.7728562"], ["盘口预测与交易成本", "https://doi.org/10.2139/ssrn.7067778"]], "paper": "paper-2026-11-26-10-2139-ssrn-7728562", "strategy": {"id": "ask-stall", "title": "主动买入很多，价格却不涨"}},
    {"id": "order-flow-imbalance", "group": "盘中观察", "name": "订单流不平衡", "en": "Order Flow Imbalance · OFI", "market": "限价订单簿", "period": "逐笔", "idea": "买一和卖一哪边在增加压力？这里既看成交，也看新增和撤单。", "formula": "最优价不动时，OFI = 买一数量变化 − 卖一数量变化。跳价时须按每次报价更新重算贡献。", "example": "买一由 80 增至 110，卖一从 70 降至 50，OFI = 30 − (−20) = +50 手。", "evidence": "原研究用美股解释同期价格变动。它可能只是描述刚才为什么涨，未来的方向和手工速度下的利润都要另测。", "test": "把计算窗口和结果窗口错开，加入实际看盘延迟。分别统计薄盘口与厚盘口的后续位移。", "links": [["订单簿事件", "https://arxiv.org/abs/1011.6402"], ["盘口预测与交易成本", "https://doi.org/10.2139/ssrn.7067778"]], "paper": "paper-2026-07-23-10-2139-ssrn-7067778", "strategy": {"id": "bid-reload", "title": "卖单打不穿，买盘反复补回"}},
    {"id": "queue-imbalance", "group": "盘中观察", "name": "最优档队列倾斜", "en": "Queue Imbalance · QI", "market": "限价订单簿", "period": "逐笔", "idea": "只拍一张盘口快照，买一和卖一哪边排队多？与 OFI 的一段时间内变化分开看。", "formula": "（买一挂量 − 卖一挂量）÷（买一挂量 + 卖一挂量）。任一侧无有效报价时跳过。", "example": "买一 150 手，卖一 50 手，倾斜度为 +0.5。买一占两侧总量 75%，这并不等于上涨概率 75%。", "evidence": "纳斯达克股票样本对下一次中间价变化有预测信息。挂单可能立即撤掉，下一跳也未必够付点差。", "test": "记录快照后真正能成交的买卖价，比较直接成交和等待限价的结果。漏单单列，别按中间价记成交。", "links": [["队列不平衡", "https://arxiv.org/abs/1512.03492"], ["盘口预测与交易成本", "https://doi.org/10.2139/ssrn.7067778"]], "paper": "paper-2026-07-23-10-2139-ssrn-7067778", "strategy": {"id": "bid-reload", "title": "卖单打不穿，买盘反复补回"}},
    {"id": "failed-breakout", "group": "盘中观察", "name": "突破失败与影线", "en": "Failed Breakout · Wick Ratio", "market": "NQ", "period": "日内", "idea": "价格试探前高又收了回来。上影线占比能量化这次试探被拒绝的程度。", "formula": "上影占比 =（最高价 − 开收盘较高者）÷（最高价 − 最低价）。再单独标记是否收回原区间。", "example": "高 110，低 100，开 102，收 104，上影占 60%。若原上沿 105，这根线已收回区间。", "evidence": "短样本 NQ 研究把影线、实体缩小和收回同时考虑，原方向延续减少。横盘同样会让延续减少，做反向仍可能亏。", "test": "固定前高形成时间，把相似波动下的突破配对。统计未来 5 分钟和 10 分钟的延续、反转与横盘。", "links": [["突破失败研究", "https://doi.org/10.21511/imfi.23(4).2026.25"]], "paper": "paper-2026-11-19-10-21511-imfi-23-4-2026-25", "strategy": {"id": "previous-low", "title": "刺破前低后收回"}},
    {"id": "option-wall-distance", "group": "盘中观察", "name": "距期权墙的距离", "en": "Option Wall Distance", "market": "SPX / ES", "period": "日内", "idea": "把指数执行价换成期货上的观察位。先排除距离近、整数位这些普通原因。", "formula": "观察线 = 盘前墙位 + 同步期货与指数的价差。距离 =（期货价 − 观察线）÷ 每跳点数。", "example": "SPX 墙在 6000，同步基差 +20，ES 观察线 6020。ES 在 6022 时，在线上 8 跳。", "evidence": "约十四年 SPX 样本的匹配研究未发现墙比类似距离的普通执行价更容易守住。盘中基差还会漂移。", "test": "固定到期范围和盘前截图。另选距开盘同样远的普通价位，比较首次接触后的净位移。", "links": [["期权墙与对照组", "https://doi.org/10.2139/ssrn.7764658"]], "paper": "paper-2026-12-09-10-2139-ssrn-7764658", "strategy": {"id": "call-wall", "title": "看涨墙上方站稳再回踩"}},
    {"id": "gamma-weighted-pcr", "group": "盘中观察", "name": "Gamma 加权看跌看涨比", "en": "Gamma-weighted PCR · 0DTE", "market": "SPX / ES", "period": "日内", "idea": "看跌和看涨成交相比，哪一边集中在对价格变化更敏感的合约上？", "formula": "同一到期日、同一窗口内，分别将每笔成交量乘当时的 Gamma 绝对值，再用看跌合计除以看涨合计。分母过小时跳过。", "example": "看跌加权量 150，看涨加权量 100，比值 1.5。每笔成交都有买卖两方，无法直接推出谁在买保护。", "evidence": "SPX 当日到期研究中，较高比值对应随后一小时收益偏弱，对极端跌幅解释有限，样本外交易未见显著利润。", "test": "只用当时已收到的数据，按比值分组观察未来一小时下行区间。同时报告平均值和最差一成。", "links": [["当日到期看跌看涨比", "https://doi.org/10.2139/ssrn.7339718"]], "paper": "paper-2026-08-25-10-2139-ssrn-7339718", "strategy": {"id": "gamma-range", "title": "正 Gamma 假设下的区间回归"}},
    {"id": "bid-ask-spread", "group": "风险与成本", "name": "买卖价差与深度", "en": "Bid-ask Spread · Depth", "market": "ES / NQ / GC", "period": "逐笔", "idea": "同样的信号，消息后一秒和一分钟的可成交成本可能差很多。先看自己的手数要吃几档。", "formula": "点差 = 卖一价 − 买一价。按每档实际可成交数量计算加权成交均价，再与决策时中间价比较。", "example": "卖一 100 有 2 手，下一档 100.25 有 3 手。买 5 手的静态均价为 100.15，较卖一多付 0.15 点。", "evidence": "CME 将点差、深度和交易成本分开衡量。闪撤与延迟会让纸面深度消失，显示的成交成本只能作估计。", "test": "记录消息前、公布后和价差恢复后三段的实际成本。用成交均价算过摩擦后，别再重复扣一次点差。", "links": [["CME 流动性方法", "https://www.cmegroup.com/education/articles-and-reports/understanding-the-cme-liquidity-tool-methodology"]], "strategy": {"id": "release-retest", "title": "数据公布后，等第二次推进"}},
    {"id": "london-range", "group": "风险与成本", "name": "伦敦时段振幅", "en": "London Range", "market": "NQ", "period": "日内", "idea": "夜里已经走得很快，开盘后的正常波动可能也更大。先判断原先的保护距离是否太窄。", "formula": "用美东 02:00 到 05:00 的最高价减最低价，和过去相同时段比较，观察 09:30 到 11:00 振幅。", "example": "夜间高 20110、低 20030，相差 80 点。近期同段中位数 50 点，今天为 1.6 倍。", "evidence": "NQ 研究发现加入分时信息能改善早盘振幅预测。它估计的是能走多远，单凭振幅无法判断哪边先动。", "test": "开盘前固定分组，比较各组早盘最大逆向波动。风险距离变大时再按每跳金额检查手数。", "links": [["伦敦时段与美股早盘", "https://doi.org/10.1016/j.finr.2026.100192"]], "paper": "paper-2026-10-30-10-1016-j-finr-2026-100192", "strategy": {"id": "gap-return", "title": "高开失守，先看缺口中点"}},
    {"id": "atr-normalized-distance", "group": "风险与成本", "name": "均线距离与真实波幅", "en": "ATR-normalized Distance", "market": "ES / NQ", "period": "日度", "idea": "同样离均线 100 点，低波动时可能走得很远，高波动时可能很普通。", "formula": "用（前收盘 − 50 日均线）÷ 14 日 ATR。真实波幅取日内高低差、最高到昨收及最低到昨收绝对距离的最大值。", "example": "前收 20100，均线 20000，ATR 为 50 点，偏离 +2 ATR。若 ATR 为 100，偏离就只有 +1。", "evidence": "相关研究结合近期盘中波动研究极端风险。偏离变大后趋势可以继续，不能把 +2 当成见顶线。", "test": "按偏离分组，比较相同回踩信号的最差损失和持有时间。只使用前一日已经完成的数据。", "links": [["ATR 与极端风险", "https://doi.org/10.2139/ssrn.7558660"]], "paper": "paper-2026-10-05-10-2139-ssrn-7558660", "strategy": {"id": "vwap-pullback", "title": "上升趋势首次回踩 VWAP"}},
    {"id": "variance-risk-premium", "group": "风险与成本", "name": "方差风险溢价", "en": "Variance Risk Premium · VRP", "market": "股指与期权", "period": "月度", "idea": "市场给未来不确定性标了多高的价？把期权隐含方差与实际波动的估计作比较。", "formula": "练习用未来一月隐含波动率的平方，减去过去一月已实现波动率的平方，二者都年化。历史值是预测的替代量。", "example": "隐含 20%，历史 15%，差为 0.20² − 0.15² = 0.0175。波动率差 5 个百分点与方差差值单位不同。", "evidence": "历史股市研究发现与后续市场收益有关，结果依赖方差度量。期权的保险定价和真实预期会同时变化。", "test": "在月末冻结输入。把未来一月实际波动只用作结果，绝不能放进当天的预测因子。", "links": [["方差风险溢价", "https://academic.oup.com/rfs/article-abstract/22/11/4463/1565787"]]},
    {"id": "gamma-exposure", "group": "风险与成本", "name": "净 Gamma 敞口估计", "en": "Gamma Exposure · GEX", "market": "SPX / ES", "period": "日内", "idea": "在给定持仓方向假设下，指数移动时，对冲需求可能如何变化？先把方向假设写出来。", "formula": "若 Gamma 按标的每变动 1 点计，单档每 1% 变动的美元敞口约为方向符号 × Gamma × 持仓量 × 乘数 × 标的价格² × 0.01。", "example": "假设 Gamma 为 0.002，持仓 100 张，乘数 100，标的 5000，绝对值约 500 万美元。换一套持仓方向假设，正负就能反过来。", "evidence": "研究中当日变化和走势有关，单用今日变化预测次日效果弱。公开持仓缺少交易商净方向，0DTE 盘中新开仓还会改变头寸。", "test": "保存当时快照，分别统计正、负、未知三组的区间突破率。再换一套符号假设，检查结果是否倒转。", "links": [["净 Gamma 研究", "https://doi.org/10.2139/ssrn.7718000"], ["期权墙与对照组", "https://doi.org/10.2139/ssrn.7764658"]], "paper": "paper-2026-11-20-10-2139-ssrn-7718000", "strategy": {"id": "gamma-range", "title": "正 Gamma 假设下的区间回归"}},
    {"id": "event-implied-move", "group": "风险与成本", "name": "公告前隐含波幅", "en": "Event-implied Move", "market": "SPX 与宏观公告", "period": "日内", "idea": "重大公告前，市场可能已经为大波动付出高价。衡量预留空间时要考虑公布时间。", "formula": "用同日到期、同执行价的平值看涨和看跌权利金相加，再除以标的价作粗略参照。", "example": "指数 6000，看涨 28 点、看跌 26 点，合计 54 点，约占 0.9%。这只是跨式成本，无法据此给出覆盖概率。", "evidence": "议息研究观察到公告前不确定性定价上升。跨式还含剩余时段的风险，不能把全部溢价归给公告，也无法由此判断方向。", "test": "固定公告前相同分钟截取双边报价，比较公布后 15 分钟振幅和到期位移，分别记录二者。", "links": [["公告与隐含波动", "https://doi.org/10.2139/ssrn.7412318"]], "paper": "paper-2026-09-11-10-2139-ssrn-7412318", "strategy": {"id": "news-failure", "title": "冲高回到消息前区间"}},
    {"id": "market-excess-return", "group": "股票风格", "name": "市场超额收益", "en": "Market Excess Return · MKT−RF", "market": "股票组合", "period": "月度", "idea": "账户赚钱可能只是因为整体市场上涨。先拆出承担市场风险得到的那部分。", "formula": "同一期间广泛股票组合的含分红收益减无风险收益。若要解释期货策略，应另外估算策略的市场贝塔。", "example": "市场月涨 2%，同期无风险收益 0.3%，市场超额收益为 1.7%。若 β 为 0.5，线性模型中市场项为 0.85%。", "evidence": "五因子框架用它控制市场暴露。股指期货还涉及资金收益与基差，同一笔融资收益不能扣两遍。", "test": "把每月策略超额收益对齐市场因子，检查去掉共同涨跌后，剩余收益还有多大。", "links": [["French 因子构造", "https://mba.tuck.dartmouth.edu/pages/faculty/Ken.French/Data_Library/f-f_5_factors_2x3.html"], ["五因子模型", "https://www.sciencedirect.com/science/article/pii/S0304405X14002323"]]},
    {"id": "small-minus-big", "group": "股票风格", "name": "规模", "en": "Small Minus Big · SMB", "market": "股票组合", "period": "月度", "idea": "比较小市值公司和大市值公司的组合收益，判断组合是否长期偏小盘。", "formula": "五因子版本分别在价值、盈利、投资三种分组下计算小盘减大盘，再平均三项差值。", "example": "三种分组的小减大分别为 2、−1、0.5 个百分点，SMB 为 +0.5 个百分点。", "evidence": "规模可能同时反映融资与流动性风险。小盘股的点差和交易冲击较大，指数之间也存在行业差异。", "test": "用官方月度序列与策略收益对齐。不能把罗素和纳指的简单价差视为纯规模因子。", "links": [["French 因子构造", "https://mba.tuck.dartmouth.edu/pages/faculty/Ken.French/Data_Library/f-f_5_factors_2x3.html"], ["五因子模型", "https://www.sciencedirect.com/science/article/pii/S0304405X14002323"]]},
    {"id": "high-minus-low", "group": "股票风格", "name": "账面市值比", "en": "High Minus Low · HML", "market": "股票组合", "period": "月度", "idea": "比较每元市值能买到多少账面净资产。低估值可能提供补偿，也可能反映公司正在恶化。", "formula": "按账面权益 ÷ 市值排序。在大盘、小盘内部各算高比值组减低比值组的收益，再取平均。", "example": "两组价值股的月收益分别为 3% 和 1%，两组成长股为 1% 和 0%，HML 为 +1.5 个百分点。", "evidence": "这是相对风格收益。无形资产的会计处理、行业结构和盈利能力都会影响解释。", "test": "用当时已公布的报表。将 HML 与盈利、投资因子一起比较，检查收益是否来自重复暴露。", "links": [["French 因子构造", "https://mba.tuck.dartmouth.edu/pages/faculty/Ken.French/Data_Library/f-f_5_factors_2x3.html"], ["五因子模型", "https://www.sciencedirect.com/science/article/pii/S0304405X14002323"]]},
    {"id": "robust-minus-weak", "group": "股票风格", "name": "经营盈利能力", "en": "Robust Minus Weak · RMW", "market": "股票组合", "period": "月度", "idea": "同样一元账面权益，公司能创造多少经营利润？可用来研究盈利持续性。", "formula": "按营业收入减销售成本、利息和销售管理费用后相对账面权益的比率排序。分别在大小盘取强减弱，再平均。", "example": "小盘强减弱为 +2 个百分点，大盘为 −0.4 个百分点，RMW 为 +0.8 个百分点。", "evidence": "盈利能力因子刻画股票组合之间的差异。一次性收益、报表延迟和行业会计差异都会让排名失真。", "test": "按实际财报可得日期再排序，单列金融行业。观察股指策略是否只在盈利风格占优的月份表现好。", "links": [["French 因子构造", "https://mba.tuck.dartmouth.edu/pages/faculty/Ken.French/Data_Library/f-f_5_factors_2x3.html"], ["五因子模型", "https://www.sciencedirect.com/science/article/pii/S0304405X14002323"]]},
    {"id": "conservative-minus-aggressive", "group": "股票风格", "name": "保守投资", "en": "Conservative Minus Aggressive · CMA", "market": "股票组合", "period": "月度", "idea": "扩张快的企业是否已经把乐观预期反映在价格里？比较资产增长慢和快的两组。", "formula": "以相邻财年总资产增长率排序，在大小盘分别计算低增长组减高增长组的收益，再平均。", "example": "公司甲资产从 100 增至 102，增长 2%。乙从 100 增至 130，增长 30%。甲更靠近保守投资组。", "evidence": "研究中的投资指企业总资产扩张。并购和拆分会造成跳变，保守也可能是缺少增长机会。", "test": "把大型并购样本单列，检查行业中性后的差异。CMA 不能从当天的期货成交量直接算出。", "links": [["French 因子构造", "https://mba.tuck.dartmouth.edu/pages/faculty/Ken.French/Data_Library/f-f_5_factors_2x3.html"], ["五因子模型", "https://www.sciencedirect.com/science/article/pii/S0304405X14002323"]]},
    {"id": "quality-minus-junk", "group": "股票风格", "name": "综合质量", "en": "Quality Minus Junk · QMJ", "market": "股票组合", "period": "月度", "idea": "把赚钱能力、增长和安全性一起看。高质量公司的估值溢价是否足以抵消经营优势？", "formula": "课堂简化版用盈利、增长、财务安全三个标准分取平均，统一为越高越好。原研究的构造更细。", "example": "三项分别是 +1.2、+0.6、−0.3，均分为 +0.5。它是相对分数，不能理解成预期收益 50%。", "evidence": "多国股票研究中多高质量、空低质量有历史风险调整收益。估值过高、风格反转或卖空成本会上调实际门槛。", "test": "与单独的盈利因子作对照，按行业分组。若两者排名高度重合，不要当成两份独立证据。", "links": [["质量因子", "https://www.aqr.com/insights/research/working-paper/quality-minus-junk"]]}
  ];
  const el=id=>document.getElementById(id);
  const storageKey='tradelog_factor_stars_v1';
  const starred=new Set();
  try{
    const saved=JSON.parse(localStorage.getItem(storageKey));
    if(Array.isArray(saved)) saved.forEach(k=>starred.add(k));
  }catch{}
  const groups={
    '全部':'先选你要回答的问题。想比较未来收益，看期货溢价。想找入场依据，看盘中观察。想控制亏损，看风险与成本。',
    '期货溢价':'这组有历史收益或定价研究，多数比较一篮子品种。单做一张合约，还要验证自己的持有期和换月成本。',
    '需复核':'不同样本、成本或市场下的结论有差异。先检查实际可用的数据和对照组。',
    '盘中观察':'用来描述成交、位置与盘口变化。即使猜中下一跳，实际可成交的价差也可能吃掉全部收益。',
    '风险与成本':'用来估计波动、滑点、资金风险或对冲环境。风险上升时，多空两边都可能受损。',
    '股票风格':'用来理解股票组合与股指的风险来源。大多需要成分股和财务数据，不能只靠期货价格还原。'
  };
  let group='全部',onlyStars=false;
  const byId=new Map(rows.map(r=>[r.id,r]));
  function updateStars(){
    el('facStars').setAttribute('aria-pressed',String(onlyStars));
    el('facStars').innerHTML=`<i class="fa-solid fa-star"></i> 只看收藏 ${rows.filter(r=>starred.has(r.id)).length}`;
  }
  function card(r){
    const tag=r.group==='风险与成本'||r.group==='需复核'?' caution':'';
    return `<article class="factor-box" data-row="${r.id}">
      <button class="fac-star" data-act="star" aria-label="收藏${r.name}" aria-pressed="${starred.has(r.id)}"><i class="fa-solid fa-star"></i></button>
      <details>
        <summary>
          <span class="fac-name"><strong>${r.name}</strong><small>${r.en}</small></span>
          <span class="fac-thesis">${r.idea}</span>
          <span class="fac-when"><b class="${tag}">${r.group}</b><small>${r.market} · ${r.period}</small></span>
          <i class="fa-solid fa-chevron-down"></i>
        </summary>
        <div class="fac-body">
          <div class="fac-math"><b>怎么算</b>　${r.formula}</div>
          <div class="arm-row"><b>举个例子</b><div>${r.example}</div></div>
          <div class="arm-row arm-fail"><b>证据边界</b><div>${r.evidence}</div></div>
          <div class="arm-row"><b>自己验证</b><div>${r.test}</div></div>
          <div class="fac-actions">
            <button data-act="note"><i class="fa-solid fa-pen"></i> 写验证笔记</button>
            ${r.strategy&&typeof Playbook!=='undefined'?`<button data-act="strategy">练习 · ${r.strategy.title} →</button>`:''}
            ${r.paper?'<button data-act="paper">读中文研读卡 →</button>':''}
          </div>
          <div class="arm-source">英文资料 ${r.links.map(([label,url])=>`<a href="${url}" target="_blank" rel="noopener noreferrer">${label} ↗</a>`).join('')}</div>
          <span role="status" class="fac-hint"></span>
        </div>
      </details></article>`;
  }
  function display(){
    const term=el('facQuery').value.trim().toLowerCase().split(/\s+/);
    const period=el('facPeriod').value;
    const list=rows.filter(r=>{
      if((group!=='全部'&&group!==r.group)||(onlyStars&&!starred.has(r.id))||(period&&period!==r.period))return false;
      const text=[r.group,r.en,r.name,r.market,r.period,r.idea,r.example,r.formula,r.evidence,r.test].join(' ').toLowerCase();
      return term.every(word=>text.includes(word));
    });
    updateStars();
    el('facGroups').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.group===group)));
    el('facHelp').textContent=groups[group];
    el('facCount').textContent=`${list.length} / ${rows.length} 个`;
    el('facResults').innerHTML=list.length?list.map(card).join(''):`<div class="factor-guide">
      <p>${onlyStars&&!starred.size?'还没有收藏。点因子旁边的星标，就可以保存到本机。':'没有符合这些条件的因子。'}</p>
      <button data-act="reset">查看全部因子</button></div>`;
    if(list.length===1)el('facResults').querySelector('details').open=true;
  }
  function draft(r){
    openNoteModal();
    el('noteFormTitle').value=`因子验证 · ${r.name}`;
    el('noteFormCategory').value='论文研读';
    el('noteFormTags').value=['量化因子',r.group,r.name].join('，');
    el('noteFormSource').value=r.links[0][1];
    el('noteFormContent').value=[
      '【研究问题】'+r.idea,'【计算口径】'+r.formula,'【注意】'+r.evidence,'【验证办法】'+r.test,
      '【品种、合约与数据可用时间】','【固定规则、持有期及对照组】','【检验区间、样本数量和未成交次数】',
      '【扣除手续费、滑点、换月后与对照组的差异】','【最差表现及不再使用的条件】'
    ].join('\n\n');
  }
  function init(){
    const root=el('view-study-factors');
    root.innerHTML=`<section class="arm-tools glass-card">
      <div class="arm-bar"><b>按用途查因子　<span id="facCount" aria-live="polite"></span></b>
        <div class="arm-filters"><input id="facQuery" type="search" aria-label="搜索因子" placeholder="搜索 动量、GEX、NQ…">
          <select id="facPeriod" aria-label="按周期筛选"><option value="">全部周期</option>${['逐笔','日内','日度','周至月','月度','多年观察'].map(p=>`<option>${p}</option>`).join('')}</select>
          <button id="facStars" title="收藏仅保存在当前浏览器" data-act="stars"></button>
        </div></div>
      <div class="lab-tabs" id="facGroups">${Object.keys(groups).map(g=>`<button data-group="${g}">${g}</button>`).join('')}</div>
      <p id="facHelp"></p>
      <details class="fac-intro"><summary>怎样判断一个因子能不能赚钱？</summary>
        <p>因子是一个可重复计算的特征。若你想验证“开盘放量的突破更好”，先把突破、放量门槛、进出时点写死，再把同一品种、同时段的普通突破作为对照。</p>
        <p>假设两组平均毛利分别是 4 跳和 2 跳，往返成本分别是 3 跳和 1 跳。扣费后都只剩 1 跳，放量筛选没有增加净收益。还要比较漏单、亏损尾部和下个季度的表现。</p>
        <p>资料链接包含论文、摘要与机构说明，部分全文需要订阅。练习中的参数只用于演示。组合研究先看高低组的收益差，再看风险和换手。若只是风险指标，就检验它能否更早识别大亏。每次只改一个条件，保留一段没用来调参数的数据。反复挑选历史赢家容易高估效果。</p>
      </details>
    </section>
    <div class="glass-card fac-list">
      <div class="fac-head"><b>点开因子，查看算法、示例与验证方法</b><span>简化演算 · 历史结果不保证未来收益</span></div>
      <div id="facResults"></div>
    </div><p class="arm-message" role="status" id="facMessage"></p>`;
    el('facQuery').oninput=display;
    el('facPeriod').onchange=display;
    root.addEventListener('click',e=>{
      const b=e.target.closest('button');
      if(!b)return;
      const {act,group:g}=b.dataset;
      if(g){group=g;display();return}
      if(act==='stars'){onlyStars=!onlyStars;display();return}
      if(act==='reset'){
        group='全部';onlyStars=false;el('facQuery').value='';el('facPeriod').value='';display();return;
      }
      const box=b.closest('[data-row]');
      if(!box)return;
      const r=byId.get(box.dataset.row);
      if(act==='star'){
        if(starred.has(r.id))starred.delete(r.id);else starred.add(r.id);
        try{localStorage.setItem(storageKey,JSON.stringify([...starred]))}
        catch{el('facMessage').textContent='浏览器未能保存收藏，当前页面仍可使用。'}
        if(onlyStars)display();
        else{b.setAttribute('aria-pressed',String(starred.has(r.id)));updateStars()}
      }
      if(act==='note')draft(r);
      if(act==='strategy')Playbook.show(r.strategy.id);
      if(act==='paper'){
        if(studyNotes.some(n=>n.id===r.paper))StudyLab.openPaper(r.paper);
        else box.querySelector('.fac-hint').textContent='研读卡尚未加载，可以先查看英文资料。';
      }
    });
    display();
  }
  function show(id){
    const r=byId.get(id);
    if(!r)return;
    onlyStars=false;
    group='全部';
    el('facPeriod').value='';
    el('facQuery').value=r.name;
    switchStudyView('factors');
    display();
    const box=Array.from(el('facResults').children).find(node=>node.dataset.row===id);
    if(box)box.querySelector('details').open=true;
  }
  function related(strategyId){
    return rows.filter(r=>r.strategy?.id===strategyId).map(r=>({id:r.id,name:r.name}));
  }
  return {init,show,related,count:rows.length};
})();
