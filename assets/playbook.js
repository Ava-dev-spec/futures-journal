const Playbook = (() => {
  const rows=[
    {"id": "opening-retest", "scene": "开盘", "title": "开盘区间突破后回踩", "markets": ["ES", "NQ"], "bar": "5 分钟", "entry": 6002.0, "stop": -13, "target": 20, "level": "开盘区间上沿", "ref": -8, "path": [-19, -13, -17, -10, -14, -12, -6, -3, 9, 24, 13, 1, -5, -7, -4, 0], "keywords": "ORB 开盘区间 美股", "reading": {"id": "paper-2026-05-05-2605_04004", "title": "五分钟突破看着准，为什么扣掉成本就没了？", "source": "https://arxiv.org/abs/2605.04004v3"}, "notes": ["等价格站到开盘区间外，回踩时再看买盘能否守住上沿。想抓的是第二次向上推进，到前高之间必须留有空间。", "用美东 09:30 至 09:45 的三根五分钟线画出最高和最低。等区间完整，再标出上方最近的隔夜高点或前日高点。", "一根五分钟线收在上沿外。首次回踩可以刺回线内，但收盘要重新站上去。后面一根线收过回踩确认线的高点，才记录多头入场。", "以回踩低点下方作为风险界线。若又收回开盘区间，提前结束这次尝试。别把一笔突破单拖成等解套。", "先看突破后的局部高点。若有足够空间继续上行，再以盘前标好的下一处压力为目标。两根线都过不了局部高点，就按停滞退出复盘。", "开盘区间已经很宽，回踩低点离得太远，或上方隔夜高点近到连一次风险都覆盖不了，就放弃。", "把第一根冲出去的线与回踩线放一起看。回踩量缩小是线索，能重新收高才是确认。追第一根和等回踩要分开统计。", "同一批交易日对比直接追突破和等回踩。把没有等到回踩的赢家也算进去，比较两组扣费后的平均盈亏。"]},
    {"id": "gap-return", "scene": "开盘", "title": "高开失守，先看缺口中点", "markets": ["NQ", "ES"], "bar": "5 分钟", "entry": 20190.0, "stop": 56, "target": -100, "level": "美股开盘价", "ref": 40, "path": [40, 63, 82, 65, 91, 70, 51, 26, 11, 30, 39, 23, 0], "keywords": "跳空 Gap", "reading": {"id": "paper-2026-10-30-10-1016-j-finr-2026-100192", "title": "纳指美股早盘会走多远，伦敦时段能帮上忙吗？", "source": "https://doi.org/10.1016/j.finr.2026.100192"}, "notes": ["高开之后买方没能守住开盘价，尝试抓回到缺口中点的那一段。到中点就重新评估，剩下半个缺口可能整天都不补。", "统一使用美东时间。假设昨日 16:00 为 20130，今天 09:30 开在 20200，缺口中点是 20165。先看开盘上冲失败，再等回到开盘价下方。", "五分钟收在开盘价下方，第一次反抽触及开盘价附近却没收回去。等价格再跌破反抽确认线低点，记为空头样本。", "保护价放在反抽高点之外。若五分钟收回开盘价上方，高开失守的依据就消失了。", "到缺口中点先结束示例交易。若途中遇到早盘低点且连续两根线不再创新低，单独记录停滞退出结果。", "中点在信号前已被触及，或高开后低点持续抬高、回落始终收在开盘价上方，都没有这个机会。", "只要昨收和今开用了不同合约，先检查换月差价。主连图上看起来很大的缺口可能根本无法交易。", "分别数到达中点、到达昨收、先碰保护价的次数。按缺口占近期日振幅的比例分组，不要混成一个回补率。"]},
    {"id": "vwap-pullback", "scene": "顺势", "title": "上升趋势首次回踩 VWAP", "markets": ["NQ", "ES", "GC"], "bar": "3 分钟", "entry": 20012.0, "stop": -60, "target": 88, "level": "当时的 VWAP", "ref": -40, "path": [-80, -50, -14, 18, 42, 28, 100, 68, 8, -17, -36, -22, -26, -16, 0], "keywords": "趋势 均价线", "reading": {"id": "paper-2026-10-05-10-2139-ssrn-7558660", "title": "离均线已经很远，先看风险还是猜反转？", "source": "https://doi.org/10.2139/ssrn.7558660"}, "notes": ["先有一段明确上行，再等第一次回到成交均价附近。想抓的是回调结束到前高之间的距离，避免在最陡的那一段追高。", "固定当日成交量加权均价 VWAP 的起算点。股指示例从美东 09:30 起算。确认均价上斜，最近两次摆动高点和低点都抬高。", "第一次回踩靠近均价，卖盘没能把收盘压到线下。等低点抬高，随后收过回踩小平台上沿，才观察做多。", "以回踩低点下方作保护。价格收回均价下方且反抽无力，按失效离场。不要把起算点往后挪来迁就持仓。", "先看前高。如果冲过前高又快速跌回，记录退出。若站稳，剩余部分可用最近一个已确认的抬高低点跟踪。", "均价走平，价格已经来回穿线三四次，或者一根放量长阴直接打穿前一个低点，跳过。", "图上的横线只标信号当时的 VWAP。回放要保留随时间变化的原线，用全日最终均价回看早盘会偷看未来。", "把首次与第三次回踩分开，统计进场到前高前的最大回撤、到达率和扣费净值。未触前高的单不能删掉。"]},
    {"id": "bear-flag", "scene": "顺势", "title": "急跌后的小平台再破位", "markets": ["GC", "NQ", "ES"], "bar": "5 分钟", "entry": 2650.0, "stop": 25, "target": -40, "level": "整理平台下沿", "ref": 8, "path": [84, 70, 39, 18, 10, 19, 12, 21, 13, 17, 10, 15, 9, 0], "keywords": "熊旗 旗形", "reading": {"id": "paper-2026-07-02-2607_01550", "title": "同一套追趋势规则，为什么换个合约就失效？", "source": "https://arxiv.org/abs/2607.01550v1"}, "notes": ["一段下跌后，反弹始终收不回失地，卖方再次把价格压出整理区。目标是恢复下跌后的第一段。", "先看十五分钟图有没有更低的高点和低点。切回五分钟图，等急跌后至少三根线重叠，反弹没有收回急跌的一半。", "事先标好横盘区上下沿。五分钟收盘跌破下沿，再按当时实际能成交的价格记空头入场。若开出就远离下沿，不补追。", "保护价在平台上沿外。跌破后马上收回平台内，先按失败处理，别等价格穿完整个平台。", "向下找前一个成交密集区或前低。离得太近就跳过。到位后若下影变长、价格推不动，按计划兑现。", "平台逐渐变宽，高点开始抬高，或者跌破线一根就走完大部分目标距离，取消计划。", "黄金报价每动 0.1 是一跳。把平台宽度换成每手金额，再比较 GC 和 MGC，别用同样手数试两种合约。", "分别标记破位后马上收回与持续收低的交易。统计失败单平均多久回到平台内，检验尽早退出能否少亏。"]},
    {"id": "previous-low", "scene": "区间", "title": "刺破前低后收回", "markets": ["ES", "GC", "NQ"], "bar": "5 分钟", "entry": 5998.5, "stop": -12, "target": 24, "level": "前一日低点", "ref": -6, "path": [20, 14, 7, 1, -3, 2, 9, 4, 0, -5, -10, -4, -5, 0], "keywords": "假突破 反转", "reading": {"id": "paper-2026-11-19-10-21511-imfi-23-4-2026-25", "title": "突破后收回区间，长影线能告诉你什么？", "source": "https://doi.org/10.21511/imfi.23(4).2026.25"}, "notes": ["价格刚刚跌穿大家都能看到的低点，却无法继续下去。若重新回到区间，观察向区间中部修复的一段。", "先标前一日相同交易时段的低点和今天的区间中部。找有来有回的早盘，避免连续刷新低点的单边行情。", "先出现低点下方的真实成交，接着五分钟线收回。第二次下探未破刚才极值，向上越过收回线高点后再记录多头。", "保护价放在这次刺破的最低成交价下方。重新收在前低之外时，提前结束假突破假设。", "先看当日区间中点或最近的成交密集区，取先遇到的一个。靠近目标时若买量增加却不涨，不再按全区间目标等待。", "价格在前低下方连续两根收稳，反抽又从下方被压回去，说明原先的反转理由已经不成立。", "用实际成交核对影线。看见挂单撤走只能说明报价变化，无法确定触发了谁的止损。", "固定前低定义，统计首次刺破后两根内收回与没有收回两组。比较接下来三根的最大有利和不利波动。"]},
    {"id": "value-return", "scene": "区间", "title": "价值区外站不住，回看成交中心", "markets": ["ES", "NQ"], "bar": "5 分钟", "entry": 6004.0, "stop": 15, "target": -24, "level": "昨日价值区上沿", "ref": 7, "path": [-22, -12, -1, 5, 10, 13, 9, 4, 2, 6, 5, 0], "keywords": "VAH VAL POC 成交量分布", "reading": {"id": "paper-2026-07-29-10-2139-ssrn-6350238", "title": "突破价值区却迟迟走不远，时间能帮你判断吗？", "source": "https://doi.org/10.2139/ssrn.6350238"}, "notes": ["价格试探昨日主要成交区上方却未能停留，随后重新进入旧区间。第一处值得观察的是昨天成交最集中的价格。", "在 ATAS 固定昨日时段和成交量分布设置，标出价值区上沿 VAH、下沿 VAL 及成交量最大的价位 POC。示例选上沿失败回落。", "五分钟重新收进价值区，反抽上沿仍收在区内。下一次跌破反抽线低点后，记空头计划。", "在区外试探高点之上设保护。若收回上沿外并继续成交，提前结束向内回归的假设。", "把昨天的 POC 当第一目标。若今天新的成交中心已在更高处形成，就按先遇到的阻力评估，不要求走到下沿。", "开盘直接跳出价值区且新成交持续堆积在外侧，或者 POC 离确认价太近，放弃回归思路。", "固定用成交量分布或时间分布中的一种。昨天的水平线盘前就应确定，不用收盘后才形成的今日轮廓改写信号。", "同样是回到价值区，对比第一次反抽失败与反复穿越上沿。统计到 POC 的时间以及从未到达的比例。"]},
    {"id": "ask-stall", "scene": "订单流", "title": "主动买入很多，价格却不涨", "markets": ["NQ", "ES", "GC"], "bar": "1 分钟", "entry": 20000.0, "stop": 36, "target": -60, "level": "前高阻力", "ref": 24, "path": [-38, -13, 5, 18, 24, 19, 12, 21, 27, 24, 19, 14, 0], "keywords": "吸收 Delta 足迹", "reading": {"id": "paper-2026-11-26-10-2139-ssrn-7728562", "title": "同一波扫单，两套软件为什么一边显示大单一边全是碎单？", "source": "https://doi.org/10.2139/ssrn.7728562"}, "notes": ["主动买单不断成交，价格却在前高附近停住。等待买方退让后，尝试抓退回上一个小平台的距离。", "先在五分钟图找前高。切到 ATAS 足迹，比较两次上攻中按卖价成交的量，以及每次上攻实际推进的跳数。", "第二次上攻主动买量仍大，价格只多走几跳就退回来。等前高下方最近的小低点被跌破，再记录空头样本。只有正 Delta 不够。", "以两次上攻的最高成交价上方为保护。若价格重新收在前高上方，且新成交在那里持续累积，结束尝试。", "先看最近一次上冲的起点。若到达前主动卖单变多但价格也不再下移，记录提前离场。", "主力合约切换、行情断流、大小单过滤条件不一致，或价格仍在持续创新高，放弃比较。", "Delta 在这里指主动买量减主动卖量。把两次上攻按相同时长比较，避免用三分钟总量和几十秒总量直接比。", "每次记录主动买量、净推进跳数和破位后的实际滑点。另留一组有大买量却没有跌破小低点的样本作对照。"]},
    {"id": "bid-reload", "scene": "订单流", "title": "卖单打不穿，买盘反复补回", "markets": ["GC", "ES", "NQ"], "bar": "1 分钟", "entry": 2652.0, "stop": -17, "target": 26, "level": "买盘反复成交区", "ref": -12, "path": [21, 11, -3, -10, -12, -6, -11, -13, -9, -12, -7, -5, 0], "keywords": "吸收 DOM 深度", "reading": {"id": "paper-2026-09-16-2609_18019", "title": "跟着盘口大单排队，撤单慢一点会怎样？", "source": "https://arxiv.org/abs/2609.18019v1"}, "notes": ["同一价格反复成交后，买方仍愿意接，随后最优买价开始抬升。想抓的是卖方暂时退让后的回弹。", "选一个盘前画好的支撑区。在盘口和逐笔成交上核对，卖单确实打到了买一，成交之后买一数量又重新增加。", "至少观察两次真实成交后的补量，最低成交价没有继续明显下移。等买一抬高，价格收过最近一次反弹高点，再记多头。", "保护价放在反复成交区最低点以下。若补量消失，卖盘连续打穿多档且收不回，按失败结束。", "先看下跌前最后一处横盘下沿。价格回到该处却出现连续主动买入也推不动时，结束回弹假设。", "只有大挂单闪现，没有对应成交，或者网络延迟使你分不清先成交还是先撤单，跳过。", "按时间顺序同时录下 DOM 深度和逐笔。反复补回可能来自很多人，无法据此断定某个大户一定会守价。", "把成交后补回和触价前撤走分成两组，比较一分钟后的位移。单列限价没能成交的机会，不能只统计接到的单。"]},
    {"id": "call-wall", "scene": "期权", "title": "看涨墙上方站稳再回踩", "markets": ["ES", "NQ"], "bar": "5 分钟", "entry": 6022.0, "stop": -14, "target": 23, "level": "换算后的看涨墙", "ref": -8, "path": [-29, -20, -13, -11, -17, -9, -3, 4, 11, 4, -3, -7, -4, 0], "keywords": "Call Wall GEX", "reading": {"id": "paper-2026-12-09-10-2139-ssrn-7764658", "title": "碰到期权墙就反手，和碰到普通整数位相比有优势吗？", "source": "https://doi.org/10.2139/ssrn.7764658"}, "notes": ["把期权墙当作事先标好的观察线。价格越过后首次回踩仍守得住，才有机会观察向上一处结构高点的延续。", "保存开盘前的看涨墙、到期范围和时间。假设 SPX 墙在 6000，同步 ES 比 SPX 高 20 点，观察线暂放在 ES 6020。NQ 要另用对应指数和价差。", "先有五分钟收在线上，再有回踩收稳。回踩后的反弹超过前一根高点才记多头样本。期权墙本身不触发交易。", "保护价在回踩低点之外。若价格重新收在线下，或发现期现差和当初换算明显不符，停止按这条线判断。", "目标来自上方事先标出的摆动高点。若先碰到突破冲高点且反复受阻，可以记录提前退出，别等下一堵墙。", "指数尚未更新、把全到期墙混成当日到期墙、盘中不断挪线，都会让这个例子失去可比性。", "用同一张盘前截图做整次复盘。旁边再画一条距开盘差不多远的普通线，看看期权信息究竟增加了什么。", "统计两类线首次回踩后同样时间内的净推进和回撤。只有期权线组扣费后仍有改善，才值得继续跟踪。"]},
    {"id": "gamma-range", "scene": "期权", "title": "正 Gamma 假设下的区间回归", "markets": ["NQ", "ES"], "bar": "5 分钟", "entry": 20010.0, "stop": 38, "target": -56, "level": "早盘区间上沿", "ref": 24, "path": [-47, -28, -3, 19, 23, 6, -21, -49, -28, -4, 18, 28, 17, 9, 17, 0], "keywords": "Gamma GEX 0DTE", "reading": {"id": "paper-2026-07-31-10-2139-ssrn-7131778", "title": "净 Gamma 正负相反，为什么零点还能完全一样？", "source": "https://doi.org/10.2139/ssrn.7131778"}, "notes": ["区间上沿再次被拒绝时，先看回到中间这一段。正 Gamma 估算只用于分组，做空依据来自价格无法留在区外。", "先确认价格反复穿过日内均价、均价接近走平，区间已来回走过。另存当时的 GEX 符号、到期集合和数据时间。", "上沿被刺穿又收回，第二次反抽高点更低。等收盘跌破最近一次回落低点，记录空头。即便估算为正，也不提前在上沿摸顶。", "保护价放在区外极值之上。若价格重新收回上沿外并在高位整理，结束区间假设。", "先选盘中已知的均价或区间中点。接近目标就按计划结束，不能因为预期波动受限而无限加仓。", "均价明显转陡、区间沿同一方向扩张，或者临近议息声明，跳过。数据源的正负号口径不清时也不要贴标签。", "持仓量无法直接告诉你做市商的净方向。即使两套工具零点重合，净 Gamma 的符号也可能不同。", "给同一种区间信号分别打上正、负和未知标签。如果三组扣费后没有稳定差别，就把 GEX 从条件里去掉。"]},
    {"id": "release-retest", "scene": "消息", "title": "数据公布后，等第二次推进", "markets": ["GC", "NQ", "ES"], "bar": "1 分钟", "entry": 2655.0, "stop": -25, "target": 41, "level": "消息前区间高点", "ref": -16, "path": [-28, -21, -19, -26, -18, 23, 54, 30, 18, 3, -11, -15, -7, 0], "keywords": "CPI 非农 议息", "reading": {"id": "paper-2026-09-11-10-2139-ssrn-7412318", "title": "议息前价格横着走，期权为什么越来越贵？", "source": "https://doi.org/10.2139/ssrn.7412318"}, "notes": ["第一波跳价过去，买卖价差恢复后，观察回踩能否守住消息前的区间。只研究重新推进的一段。", "按当日经济日历对齐公布时刻。先画公布前十五分钟的高低点，记录平常点差。示例用黄金向上突破，第一波只观察。", "等至少两根完整一分钟线走完，点差恢复到事前常见范围。首次回踩守住原高点，随后收过上一根高点，才按届时可成交价演练多头。", "保护价放在回踩低点下方。若一分钟收回消息前区间，结束延续判断。跳价时实际损失可能超过图上距离。", "先看消息第一波高点。若回到高点仍有推进，再观察盘前标记的下一处阻力。后续发布或记者会前单独结束本轮统计。", "盘口仍跳档、报价有延迟、另一条重要数据即将公布，或第一波高点近到无法覆盖风险，都跳过。", "把判断时间和实际可成交时间分开，别用新闻刚出现时的理想成交价。关联研究讨论股指议息波动，黄金样例另需验证。", "用实际延迟和再多滑两跳两种条件重算。比较第一波追价与第二次推进各自漏单率和最差一笔。"]},
    {"id": "news-failure", "scene": "消息", "title": "冲高回到消息前区间", "markets": ["ES", "NQ", "GC"], "bar": "3 分钟", "entry": 6010.0, "stop": 23, "target": -32, "level": "消息前区间上沿", "ref": 12, "path": [-26, -15, -2, 8, 1, 39, 52, 30, 8, 2, 11, 7, 0], "keywords": "FOMC CPI 非农", "reading": {"id": "paper-2026-12-15-10-2139-ssrn-7785419", "title": "早上现货很静，期权却在防下午突然跳价", "source": "https://doi.org/10.2139/ssrn.7785419"}, "notes": ["消息把价格推到区间外，但随后又跌回原地。反抽仍然上不去时，观察向消息前成交中心回落的机会。", "公布前固定最近一段平衡区，标出上下沿和成交中心。等第一波冲高结束，观察价格是否真正收回区内。", "首次三分钟收回区间后，不追这根长阴。等反抽触及旧上沿却没能收在外面，随后跌破反抽确认线低点，再记空头。", "保护价设在反抽高点上方。重新收在区外，说明失败突破的判断已失效。不要把保护价移回消息尖峰。", "以消息前成交中心为参考，先到达就结束示例。若两根线都无法远离上沿，按时间退出另作统计。", "仅靠一条新闻标题判定利空或利多，或盘中还有第二次发布、价差未恢复，都不符合这个练习。", "“第二次推进”和“冲高失败”共用一张盘前图。前者回踩守在外面，后者收回里面再反抽失败。没有明确收盘位置时两边都不做。", "按每次独立公告统计，先标延续、失败或未确认，再看结果。把来回扫过两边的日期单列出来，观察累计损失。"]}
  ];
  let visible=rows, current=rows[0], scene='全部', onlyStars=false;
  const storageKey='tradelog_strategy_stars_v1';
  const byId=id=>document.getElementById(id);
  const stars=new Set();
  try{
    const list=JSON.parse(localStorage.getItem(storageKey));
    if(Array.isArray(list)) list.forEach(id=>stars.add(id));
  }catch{}
  const fmt=(x,places=2)=>x.toFixed(places);
  const symbol=s=>s.markets[0];
  const side=s=>Math.sign(s.target);
  const dir=s=>s.target>0?'多':'空';
  const price=(s,offset)=>fmt(s.entry+offset*StudyLab.contract(symbol(s))[0],symbol(s)==='GC'?1:2);
  const num=s=>String(rows.indexOf(s)+1).padStart(2,'0');

  // All plotted prices use tick offsets from the hypothetical entry. There are no future bars.
  function setupChart(s){
    const w=540,h=154;
    const bottom=Math.min(...s.path)-4,top=Math.max(...s.path)+4;
    const y=t=>12+(top-t)/(top-bottom)*(h-24);
    const dx=(w-116)/(s.path.length-1);
    const line=(value,text,color)=>`<line x1="8" x2="${w-100}" y1="${y(value)}" y2="${y(value)}" stroke="${color}" stroke-dasharray="5 4"/>
      <text x="${w-8}" y="${y(value)+4+(value===0?0:Math.sign(-value)*Math.max(0,17-Math.abs(y(value)-y(0))))}" font-size="13" font-weight="600" fill="${color}" text-anchor="end">${text}</text>`;
    return `<svg viewBox="0 0 ${w} ${h}" role="img" aria-label="${s.title}，${s.level}为${price(s,s.ref)}，最后一根确认后假设成交在${price(s,0)}。">
      ${[0.2,0.5,0.8].map(k=>`<path d="M8 ${h*k}H${w-100}" stroke="#e3eee8"/>`).join('')}
      <rect x="${w-116-dx+6}" y="4" width="${dx+4}" height="${h-8}" rx="5" fill="#d8f2e5"/>
      ${line(s.ref,price(s,s.ref),'#906122')}${line(0,price(s,0),'#047857')}
      ${s.path.slice(1).map((c,i)=>{
        const o=s.path[i], x=8+dx*(i+0.5), color=c>=o?'#057f60':'#ca5853';
        return `<g stroke="${color}" fill="${color}"><path d="M${x} ${y(Math.max(o,c)+1)}V${y(Math.min(o,c)-1)}" stroke-width="1.5"/>
          <rect x="${x-6}" y="${y(Math.max(o,c))}" width="12" height="${Math.max(2,Math.abs(y(c)-y(o)))}" rx="1"/></g>`;
      }).join('')}</svg>`;
  }
  function highlight(s){
    const on=stars.has(s.id);
    return `<button id="armStar" data-action="star" aria-pressed="${on}"><i class="fa-solid fa-star"></i> ${on?'已收藏':'收藏'}</button>`;
  }
  function costResult(){
    const s=current, product=byId('armContract').value;
    const cost=byId('armCost'), delay=byId('armLate'), out=byId('armResult');
    if(!cost.validity.valid||!delay.validity.valid){
      out.textContent='请填写非负金额和整数跳数。';
      return;
    }
    const n=delay.valueAsNumber, fee=cost.valueAsNumber;
    const value=StudyLab.contract(product)[1];
    const risk=(Math.abs(s.stop)+n)*value+fee;
    const reward=(Math.abs(s.target)-n)*value-fee;
    const initial=(Math.abs(s.target)*value-fee)/(Math.abs(s.stop)*value+fee);
    if(reward<=0){
      out.textContent='按这个成交价和成本，即使走到原目标也没有净利润。请重看计划，别靠把目标移远来凑盈亏比。';
      return;
    }
    out.innerHTML=`<p>按 ${product} 一手、每跳 $${value}，假设在 <b>${price(s,n*side(s))}</b> 成交。</p>
      <div class="arm-numbers"><div>到保护价净亏<b>$${fmt(risk)}</b></div><div>到目标净赚<b>$${fmt(reward)}</b></div><div>净盈亏比<b>${fmt(reward/risk)} 倍</b></div></div>
      <p>${n?`比原来晚 ${n} 跳，净盈亏比从 ${fmt(initial)} 变为 ${fmt(reward/risk)}。`:'试着增加追价跳数，保持保护价和目标不动。'}若每笔只在这两处离场，打平胜率为 ${fmt(100*risk/(risk+reward),1)}%，实际胜率未知。</p>`;
  }
  function display(){
    const list=byId('armList'),card=byId('armCard'),pick=byId('armPick');
    const term=byId('armQuery').value.trim().toLowerCase(), market=byId('armMarket').value;
    visible=rows.filter(s=>(scene==='全部'||s.scene===scene)&&(!market||s.markets.includes(market))&&
      (!onlyStars||stars.has(s.id))&&[s.title,s.level,s.scene,s.markets.join(' '),s.markets.map(t=>'M'+t).join(' '),s.keywords,...s.notes].join(' ').toLowerCase().includes(term));
    if(!visible.includes(current))current=visible[0];
    byId('armCount').textContent=`${visible.length} / ${rows.length} 套`;
    byId('armStars').setAttribute('aria-pressed',String(onlyStars));
    byId('armStars').innerHTML=`<i class="fa-solid fa-star"></i> 只看收藏 ${rows.filter(s=>stars.has(s.id)).length}`;
    byId('armScenarios').querySelectorAll('button').forEach(b=>b.setAttribute('aria-pressed',String(scene===b.dataset.scene)));
    byId('armSide').hidden=!current;
    pick.hidden=!current;
    if(!current){
      list.innerHTML=pick.innerHTML='';
      card.innerHTML=`<p>${onlyStars&&stars.size===0?'还没有收藏。打开一套策略，点右上角的星标就能收藏。':'没有符合筛选条件的策略。'}</p><button data-action="reset">查看全部策略</button>`;
      return;
    }
    list.innerHTML=visible.map(s=>`<button aria-pressed="${s===current}" data-select="${s.id}"><small>${num(s)}</small><span>${s.title}${stars.has(s.id)?' ★':''}<em>${s.scene}　·　${s.markets.join(' / ')}</em></span></button>`).join('');
    pick.innerHTML=visible.map(s=>`<option value="${s.id}" ${s===current?'selected':''}>${num(s)}　${s.title}</option>`).join('');
    const s=current, [edge,context,signal,fail,exit,avoid,tip,review]=s.notes;
    const related=typeof Factors==='undefined'?[]:Factors.related(s.id);
    const product=symbol(s);
    const micro='M'+product;
    const row=(label,body,cls='')=>`<div class="arm-row ${cls}"><b>${label}</b><div>${body}</div></div>`;
    card.innerHTML=`<div class="arm-title"><div><small>${num(s)}　/　${s.scene}　·　${s.markets.join(' / ')}</small>
        <h3>${s.title}</h3></div>${highlight(s)}</div>
      <div class="arm-edge"><b>机会在哪</b>　${edge}</div>
      <div class="arm-figure">
        <div class="arm-legend"><b>${product} · ${s.bar} · ${dir(s)}头示例</b><span>${s.level} ${price(s,s.ref)}</span></div>
        ${setupChart(s)}
        <div class="arm-numbers"><div>假设入场<b>${price(s,0)}</b></div><div>保护价 · ${Math.abs(s.stop)} 跳<b>${price(s,s.stop)}</b></div><div>参考目标 · ${Math.abs(s.target)} 跳<b>${price(s,s.target)}</b></div></div>
        <p>示意图只画到确认线。绿线是假设成交价，棕线是观察位。目标按计划终点演算，提前退出或跳价都会改变结果。保护价不保证成交。</p>
      </div>
      ${row('适用盘面',context)}${row('入场确认',signal)}${row('认错条件',fail,'arm-fail')}${row('怎么退出',exit)}
      ${row('这次跳过',avoid,'arm-fail')}${row('手工技巧',tip)}
      <details class="arm-cost"><summary>如果追晚几跳，还值得做吗？</summary>
        <p>用示例合约算一手。往返成本包括两边费用和额外滑点，不重复计算已经输入的追价。</p>
        <div class="arm-fields"><label>合约<select id="armContract"><option>${product}</option><option>${micro}</option></select></label>
        <label>追价（跳）<input id="armLate" type="number" required min="0" max="10000" step="1" inputmode="numeric" value="0"></label>
        <label>往返成本 $<input id="armCost" type="number" min="0" max="100000" step="0.01" required inputmode="decimal" value="8"></label></div>
        <div id="armResult" aria-live="polite"></div>
        <p>金额仅供演算，切换合约后请按自己的费率调整。试算只看一笔的盈亏空间，未估计发生概率。</p>
      </details>
      <div class="arm-practice"><b>用回放验证</b><p>${review}</p><button data-action="note"><i class="fa-solid fa-pen"></i> 用这套策略写复盘</button></div>
      ${related.length?`<div class="arm-source">相关因子 ${related.map(r=>`<button data-factor="${r.id}">${r.name} →</button>`).join('')}</div>`:''}
      ${s.reading?`<div class="arm-source">相关研究 · 仅作背景
        <button data-action="paper">${s.reading.title} →</button>
        <a href="${s.reading.source}" target="_blank" rel="noopener noreferrer">英文原文 ↗</a>
        <span id="armHint" role="status"></span>
      </div>`:''}
      ${s.refs&&s.refs.length?`<div class="arm-source">官方参考 · 规则与背景
        ${s.refs.map(r=>`<a href="${r.url}" target="_blank" rel="noopener noreferrer">${r.label} ↗</a>`).join('')}
      </div>`:''}`;
    costResult();
  }
  function draft(){
    const s=current;
    openNoteModal();
    byId('noteFormTitle').value=`${s.title} · ${symbol(s)} 回放`;
    byId('noteFormTags').value=['策略武器库',s.scene,s.title,symbol(s)].join('，');
    byId('noteFormCategory').value=({'订单流':'订单流与盘口','期权':'期权墙与GEX'})[s.scene]||'市场结构与Setup';
    byId('noteFormSource').value=`策略武器库 · ${num(s)} · ${s.title}`;
    byId('noteFormContent').value=[
      '【验证问题】'+s.notes[7], '【实际合约、时段及行情环境】','【盘前标记的关键价位】',
      '【触发条件】'+s.notes[2],'【是否触发，是否放弃，为什么】',
      '【失效条件】'+s.notes[3],'【计划入场、保护价、目标与手数】',
      '【实际进出价、费用与净盈亏】','【最大逆向波动、错过的机会与改进】'
    ].join('\n\n');
  }
  async function loadExtraStrategies(){
    try{
      const res=await fetch('./data/strategies-33.json?v=20261223v1');
      if(!res.ok)return;
      const extra=await res.json();
      if(!Array.isArray(extra)||!extra.length)return;
      const existingIds=new Set(rows.map(r=>r.id));
      let added=0;
      extra.forEach(item=>{
        if(item&&item.id&&!existingIds.has(item.id)){
          rows.push(item);
          existingIds.add(item.id);
          added++;
        }
      });
      if(added){
        const scenEl=byId('armScenarios');
        if(scenEl)scenEl.innerHTML=['全部',...new Set(rows.map(s=>s.scene))].map(t=>`<button data-scene="${t}">${t}</button>`).join('');
        display();
        if(typeof activeStudyView!=='undefined'&&activeStudyView==='arsenal'){
          const badge=document.getElementById('studyCountBadge');
          if(badge)badge.innerText=rows.length+' 套';
        }
      }
    }catch{}
  }
  function init(){
    const root=byId('view-study-arsenal');
    root.innerHTML=`<section class="arm-tools glass-card">
      <div class="arm-bar"><b>按盘面选策略　<span id="armCount"></span></b>
        <div class="arm-filters"><input type="search" id="armQuery" aria-label="搜索策略" placeholder="搜索 VWAP、缺口、吸收…">
        <select id="armMarket" aria-label="适用品种"><option value="">全部品种</option><option value="ES">标普 ES / MES</option><option value="NQ">纳指 NQ / MNQ</option><option value="GC">黄金 GC / MGC</option></select>
        <button id="armStars" title="收藏仅保存在当前浏览器" data-action="stars"></button></div></div>
      <div id="armScenarios" class="lab-tabs">${['全部',...new Set(rows.map(s=>s.scene))].map(t=>`<button data-scene="${t}">${t}</button>`).join('')}</div>
      <p>用历史回放练习（含原 12 套武器库 + 33 套手工期货策略，共 45 套）。图中价格、门槛和目标均为虚构示例，未经实盘验证。先看认错条件，再看扣费后的空间。<a href="https://www.cmegroup.com/education/courses/trade-and-risk-management/proper-position-size" target="_blank" rel="noopener noreferrer">仓位管理 ↗</a>　<a href="https://www.cmegroup.com/education/courses/futures-trading-mechanics-and-regulation/futures-order-types" target="_blank" rel="noopener noreferrer">订单风险 ↗</a></p>
      </section><div class="arm-layout"><div id="armSide"><nav class="glass-card" id="armList" aria-label="策略列表"></nav><select id="armPick" aria-label="切换策略"></select></div>
      <article class="glass-card" id="armCard"></article></div><p class="arm-message" id="armMessage" role="status"></p>`;
    byId('armQuery').oninput=display;
    byId('armMarket').onchange=display;
    byId('armPick').onchange=e=>{current=rows.find(s=>s.id===e.target.value);display()};
    byId('armCard').oninput=costResult;
    root.addEventListener('click',e=>{
      const b=e.target.closest('button');
      if(!b)return;
      const {action,select,scene:t}=b.dataset;
      if(b.dataset.factor){Factors.show(b.dataset.factor);return}
      if(action==='note'){draft();return}
      if(action==='paper'){
        if(current.reading&&studyNotes.some(n=>n.id===current.reading.id))StudyLab.openPaper(current.reading.id);
        else if(byId('armHint'))byId('armHint').textContent='研读卡尚未加载，可以先查看英文原文。';
        return;
      }
      if(action==='star'){
        if(stars.has(current.id))stars.delete(current.id);
        else stars.add(current.id);
        try{localStorage.setItem(storageKey,JSON.stringify([...stars]))}
        catch{byId('armMessage').textContent='浏览器未能保存收藏，当前页面仍可使用。'}
        if(!onlyStars){
          byId('armStar').outerHTML=highlight(current);
          const line=byId('armList').querySelector('[aria-pressed="true"] span');
          line.firstChild.textContent=current.title+(stars.has(current.id)?' ★':'');
          byId('armStars').innerHTML=`<i class="fa-solid fa-star"></i> 只看收藏 ${rows.filter(s=>stars.has(s.id)).length}`;
          return;
        }
      }
      if(action==='stars')onlyStars=!onlyStars;
      if(action==='reset'){scene='全部';onlyStars=false;byId('armQuery').value='';byId('armMarket').value=''}
      if(t)scene=t;
      if(select)current=rows.find(s=>s.id===select);
      display();
      if(select && byId('armCard').getBoundingClientRect().top<0)byId('armCard').scrollIntoView({block:'start'});
    });
    display();
    loadExtraStrategies();
  }
  function show(id){
    scene='全部';
    onlyStars=false;
    byId('armQuery').value='';
    byId('armMarket').value='';
    current=rows.find(s=>s.id===id)||rows[0];
    switchStudyView('arsenal');
    display();
  }
  return {init,show,get count(){return rows.length}};
})();
