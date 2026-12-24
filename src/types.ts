import type { Edge, Node } from '@xyflow/react';
import type { SpaceRacerKind, U60RecreationKind } from './data/u60Recreation';
// ============================================================================
// 数据模型 —— 这是整个计算器的架构核心。
//
// 画布是一张「二分图」：物质节点(Material) 与 配方节点(Recipe) 交替相连。
//   - Material：一种物质 / 资源（氧气、污染水、塑料、热量……）
//   - Recipe：产出某物质的「一种方式」（建筑 / 动物 / 植物 / 自定义过程）
//             例如：天然气发电机、壁虎(剽蚂)、石油压制 都是 Recipe
// ============================================================================

/** 单位：ONI 气/液/固按质量(g/s)，热量(MDTU/周期)，动物/建筑数量(count)；电力只作驱动元数据展示。 */
export type Unit = 'g/s' | 'kg/s' | 'W' | 'kJ/cycle' | 'MDTU/cycle' | 'kcal/s' | 'count' | 'hex/s';

export type MaterialCategory =
  | 'gas'
  | 'liquid'
  | 'solid'
  | 'power'
  | 'heat'
  | 'food'
  | 'critter'
  | 'other';

/** 一种物质 / 资源 */
export interface Material {
  id: string;
  name: string;
  /** 英文名（用于搜索 / 对照） */
  nameEn?: string;
  category: MaterialCategory;
  unit: Unit;
  /** 游戏元素标签；用于把固态工业产物与自然固体在添加菜单中分开。 */
  tags?: readonly string[];
}

/** 配方上的一个端口：每 1 台建筑 / 每 1 只动物 每秒 消耗或产出某物质的「基准速率」。
 *  rate 恒为正，是输入还是输出由它出现在 inputs 还是 outputs 决定。 */
export interface Port {
  materialId: string;
  rate: number;
  /** 游戏明确指定的固定产出温度；仅输出端口使用。 */
  temperatureC?: number;
}

export type RecipeKind = 'building' | 'critter' | 'plant' | 'custom';

/** 一个转化过程。求解时整体乘以 count（待求解的台数 / 只数）。 */
export interface Recipe {
  id: string;
  name: string;
  kind: RecipeKind;
  inputs: Port[];
  outputs: Port[];
  note?: string;
}

/** 左侧候选库：所有可拖入画布的物质与配方。
 *  v1 为自定义示例数据；之后可导入官方 ONI 数据替换。 */
export interface Library {
  materials: Record<string, Material>;
  recipes: Record<string, Recipe>;
}

export type GeyserConfigMode = 'quick' | 'game';
export type GeyserRateInputMode = 'peak' | 'average';
export interface GeyserConfig {
  mode?: GeyserConfigMode;
  tuners?: number;
  /** quick 模式内部值：非休眠活跃期均值 g/s。UI 暴露为「平均产出」并按 yearPct 换算到这里。 */
  activeAvgGs?: number;
  /** quick 模式内部值：活跃期间喷发时间占比，0~1。UI 不直接拖动，摘要/调谐耗材会使用。 */
  eruptionPct?: number;
  /** quick 模式内部值：全年活跃占比，0~1。UI 暴露为「平均每周期活跃时间」。 */
  yearPct?: number;
  /** game 模式：流量输入是游戏面板的喷发秒产量，还是平均产出。 */
  gameRateMode?: GeyserRateInputMode;
  gamePeakRateGs?: number;
  gameAverageRateGs?: number;
  eruptionPeriodSec?: number;
  eruptionDurationSec?: number;
  activePeriodCycles?: number;
  activeDurationCycles?: number;
}

// ----------------------------------------------------------------------------
// 画布上的节点数据负载（React Flow node.data）。
// 用 type 而非 interface，以满足 React Flow 对 node data 的类型约束。
// ----------------------------------------------------------------------------

// 物质节点 = 资源枢纽：汇生产者/消费者，并自带「对外开口」externalPort（旧 boundary 折叠进来）。
//  · 不设 externalPort：无图内生产者的源端按需取用；普通物料默认 hold 允许余量留在本节点；服务等账本保留专用方程。
//  · {mode:'pin',value}：用户供需条件，以符号表示方向（负=图外供给量，正=图外需求量），不是严格净流量等式。
//      - 输入(value<0)=最多可用 X：实际输入在 0..X，按需取用；不要求取满，不足不会额外补入。
//      - 输出(value>0)=至少提供 Y：拉动上游，允许整数对齐或利用供给后多生产；不是总产量上限。
//    两项条件同时存在时均须保留，仍遵守用户固定数量、容量和整数限制；真实供需冲突不能靠丢弃需求绕过。
//  · {mode:'balance'}：从建模起把生产侧与消费侧剪开，各自按供需条件计算，在此结算生产−消费的净额。
//    派生供给和需求使用同一规则；仅传递已确定的跨区条件，不把本区自身盈余重新当成新增输入目标。
//    剪开只改变求解投影，不改源图，也不把求解数量或派生边界写成用户固定值。
//    默认净额只能输出；消费侧开口不是新的外部供给。严格无解时，无图内生产者的源端点可按下游硬需求补入，
//    内部断点仍仅按原有用户硬约束的上下游固定或锁环条件兜底，派生条件不能增加补入资格。
//    - 旧存档省略 dir 时按 dir:'out' 解释；少数确实表示外部补入的模型端口显式使用 dir:'in'。
//    - priority（1-9，默认 1）保留给显式输入方向的来源竞争；输出断点不使用进口优先级。
export type FlowUnit = 'kg' | 'g' | 'count' | 'kcal' | 'power' | 'heat' | 'growth' | 'distance';
/** 固定边界输入的原始显示数值；带方向符号，不保存可由导入任意指定的分数。 */
export type FlowValueSource = {
  schemaVersion: 1;
  materialId: string;
  unit: FlowUnit;
  displayValue: number;
};
export type MaterialExternalPort =
  | { mode: 'pin'; value: number; source?: FlowValueSource }
  | { mode: 'balance'; priority?: number; dir?: 'in' | 'out' } // 省略 dir 兼容旧档，但求解时按 'out'；显式 'in' 仅用于确需补入的模型口
  // 仅保留旧档类型；规范化后把方向/优先级迁移到独立 transport。
  | { mode: 'pool'; role: 'deposit' | 'withdraw'; pool?: string; priority?: number };

/** 有向运输连接：本地物质经连续转运过程连接同通道账本，与本地外部边界独立。 */
export type MaterialTransport = {
  channel: string;
  /** 旧共享节点存档可能尚未选择方向；缺省表示待配置，不能参与完整求解。 */
  role?: 'deposit' | 'withdraw';
  /** 两侧路线优先级，默认 5；不赋予中间账本外排或外部补入资格。 */
  priority?: number;
};

/** Legacy stock rules, read only when migrating older documents. */
export type MaterialSurplusPolicy = 'hold' | 'all';
/** Explicit normal is persisted so cancelling a catalog default survives reload. */
export type MaterialSettlement = 'normal' | 'breakpoint' | 'all';

export type MaterialNodeData = {
  kind: 'material';
  materialId: string;
  /** 可选：当前已有库存总量，单位为 flowUnitWord(materialId) 对应的非时间单位（kg / kcal / 个等）。
   *  仅用于推算「库存可维持多少供应周期」，不参与稳态供需求解，不影响现有 pin/balance 规则。 */
  stockAmount?: number;
  /** 纯名称测试物质。materialId 是稳定求解身份，name 只负责展示；改名不会断开连线。 */
  testMaterial?: TestMaterialConfig;
  /**
   * UnitMass 物品实际携带的主要元素。只有同一物品 id 可能对应多个
   * PrimaryElement 时才需要保存；固定主要元素仍由物品目录直接推导。
   */
  itemMaterial?: ItemMaterialBinding;
  transport?: MaterialTransport;
  externalPort?: MaterialExternalPort;
  settlement?: MaterialSettlement;
  /** Automatic initial choice; editing it makes it authored. Does not keep orphan ports alive. */
  settlementSource?: 'default';
  /** @deprecated Use settlement. Old stock defaults are migrated at document ingress. */
  surplusPolicy?: MaterialSurplusPolicy;
  /** 内置模板或剪刀显式声明的折叠系统端口；净流量为 0 时仍保留可见结构关系。 */
  foldPortDirection?: 'input' | 'output';
  /** 物质状态温度：solve=独立待求；fixed=用户固定；variable=具名共享待求；ignore=不进入热量方程。 */
  temperature?: MaterialTemperatureConfig;
};

export type ItemMaterialBinding = {
  primaryElementId: string;
  /** manual=用户指定；recipe/prefab/state=由游戏中的来源语义确定。 */
  source: 'manual' | 'recipe' | 'prefab' | 'state';
};

export type MaterialTemperatureConfig = {
  mode: 'solve' | 'fixed' | 'variable' | 'default' | 'ignore';
  valueC?: number;
  /** 内部存档引用；用户语义以规范化后的 variableName 为准，同名即同一等温关系。 */
  variableId?: string;
  /** 等温关系名称；相同规范化名称的物质节点共享一个待求温度。 */
  variableName?: string;
  defaultSource?: 'transition' | 'temperature-change' | 'producer';
  /** 待求温度涉及 Heat 时的方向提示：input=吸热升温，output=放热降温。 */
  heatSide?: 'input' | 'output';
  editedAt?: number;
};

/** 驱动节点（建筑/小动物/植物/间歇泉/相变的一个实例）。
 *  - processId = 实体代表配方，只用来定**身份**（图标/名/可选配方列表），本身不一定激活。
 *  - recipeIds = 已**激活**(已生成输入输出物质)的配方集合。空 = 刚放下的「裸」节点(安静待配置)。
 *  整节点共用一个 count(总台数)，多配方占比由求解器分配(信息不足→边虚线)。用 recipeIdsOf() 取激活集。 */
export type IgnoredProcessPort = {
  materialId: string;
  direction: 'input' | 'output';
  itemMaterial?: ItemMaterialBinding;
  /** 恢复时优先接回仍存在的原物质节点；节点已删除则重新创建端口。 */
  materialNodeId?: string;
};

export type ProcessNodeData = {
  kind: 'process';
  processId: string;
  /** 不关心的输入/输出：不连接、不约束求解，实际流量仍计入顶部汇总。 */
  ignoredPorts?: IgnoredProcessPort[];
  /** 一艘SO火箭的构型与巡航工况；装载为库存，端口为每周期等效流量。 */
  rocket?: import('./data/rocketModel').RocketConfig;
  /** 可由用户直接定义输入、输出系数的纯名称测试驱动。 */
  testDriver?: TestDriverConfig;
  /** 已激活的配方 id 集合(在详情里点配方才加入并生成 I/O)。空/缺省 = 裸节点,无 I/O、求解器忽略 */
  recipeIds?: string[];
  /** 配方排序(多配方溢出):数组越靠前越优先;未列出的激活配方按 recipeIds 原顺序补在末尾。 */
  recipeOrder?: string[];
  /** 台数 / 只数 / 株数 / 个数（整个节点的总数）；undefined = 交给求解器计算 */
  count?: number;
  /** 是否由用户固定运行数量；未固定时交给求解器计算。 */
  pinned?: boolean;
  /** @deprecated 只用于读取旧图；导入时移除，固定数量统一表示运行数量。 */
  mode?: 'run' | 'cap';
  /** @deprecated 旧画布的单食物选择；新数据使用 foodIds。 */
  foodId?: string;
  /** 复制人专用：可替代食物的有序列表，越靠前越优先；空数组=不设置食物，缺省=兼容旧画布使用冰霜汉堡。 */
  foodIds?: string[];
  /** 复制人专用：「饥饿」难度 id（CalorieBurn 设置：无胃者/节食/默认/饥肠辘辘/无底胃），缩放食物需求。缺省 = 'default'(×1) */
  calorieSetting?: string;
  /** 复制人专用：卫生设施配置。直接排污投影为自身端口；厕所及其它设施投影为普通“设施使用”事件输出。 */
  duplicant?: DuplicantConfig;
  /** 独立复制人设施节点：光照、使用频率与共享容量运行条件。 */
  duplicantFacility?: DuplicantFacilityRuntimeConfig;
  /** 仿生人专用：电池/润滑配置（电池类型·是否润滑·润滑剂）。算出各端口速率，见 processes.bionicPorts。 */
  bionic?: BionicConfig;
  /** 单体和单次的热量估算，仅供详情面板显示。 */
  biologicalHeatEstimate?: BiologicalHeatEstimateConfig;
  /** Original discarded thermal-plugin data and association IDs for archival round trips. */
  retiredThermalPlugins?: { node: Node<ThermalPluginNodeData>; links: Edge[] }[];
  /** 小动物专用：牧场配置（野生/驯化·喂食·幸福度·收获·补充方式）。算出各端口速率，见 critterModel.ts。 */
  critter?: CritterConfig;
  /** 植物专用：种植配置（野生/人工·变异·增速·种子·外壳）。算出各端口速率，见 plantModel.ts。 */
  plant?: PlantConfig;
  /** 试验体52B专用：一棵固定存在的食物→树液转换配置。算出各食物端口速率，见 sapTreeModel.ts。 */
  sapTree?: SapTreeConfig;
  /** 间歇泉专用：quick=拖条调平均产出/活跃时间；game=直接填游戏分析面板的峰值/平均、喷发期、活跃期。 */
  geyser?: GeyserConfig;
  /** 辐射粒子发生器专用：按发生器下方一格辐射强度估算辐射粒子产出。 */
  radboltGenerator?: RadboltGeneratorConfig;
  /** 人力发电机专用：按长期平均运行率折算发电与复制人占用。 */
  manualGenerator?: ManualGeneratorConfig;
  /** 机器人能源：飞寻机通电比例/移动电源；扫扫采用固定的标准昼夜估算。 */
  robotEnergy?: RobotEnergyConfig;
  /** 藻类箱专用：光照只提高氧气产量；环境 CO₂ 可选吸收且不门控主转换。 */
  algaeHabitat?: AlgaeHabitatConfig;
  /** 制冰机专用：入口水温决定吞吐，侧屏选项决定产出冰或雪。 */
  iceMachine?: IceMachineNodeConfig;
  /** 数据挖掘仪专用：机器自身温度决定自动生产速度。 */
  dataMiner?: DataMinerNodeConfig;
  /** 蒸汽涡轮专用：真实建筑，蒸汽→水+涡轮废热；发电量作为节点旁电力标记。 */
  steamTurbine?: SteamTurbineNodeConfig;
  /** 研究性反应堆专用：默认抽象为浓缩铀→核废料+热量，也可显式核算水冷却剂。 */
  researchReactor?: ResearchReactorNodeConfig;
  /** 地热热泵专用：按 12 吨批次混合液体，并通过 1–3 个地热排气口排出相变后的产物。 */
  geothermalHeatPump?: GeothermalHeatPumpNodeConfig;
  /** 可被电控站调校的发电机：Buff 激活时功率 +50%，长期平均计入重装空窗并持续消耗微芯片。 */
  generatorTune?: GeneratorTuneConfig;
  /** 电控站专用：制作微芯片的复制人属性、光照和精炼金属原料。 */
  powerControlStation?: PowerControlStationNodeConfig;
  /** 农业站专用：制作微肥的复制人机械属性与工作格光照。 */
  farmStation?: FarmStationNodeConfig;
  /** ComplexRecipe 人工工作站：操作者属性、工作格光照与房间工作效率。 */
  manualWork?: ManualWorkConfig;
  /** 液体加热器专用：常规/高功率模式决定耗电与总产热。 */
  liquidTepidizer?: LiquidTepidizerNodeConfig;
  /** 液冷机/温控器专用：把冷端热量搬到热端；耗电量作为节点旁电力标记。 */
  heatTransfer?: HeatTransferNodeConfig;
  /** 温度变化专用：物质流从输入温度到输出温度；热账作为 Heat 端口进入物质求解。 */
  temperatureChange?: TemperatureChangeNodeConfig;
  /** 相变专用：显式相变/强制相变；输入温度与相变温度写在驱动节点，输出物质带相变温度。 */
  transition?: TransitionNodeConfig;
  /** 普通配方驱动的 Heat 输入核算；热设施/植物/温度驱动使用各自配置里的同名字段。 */
  heatMode?: 'normal' | 'ignore';
};

export type TestMaterialConfig = {
  schemaVersion: 1;
  name: string;
  /** 由某个测试端口自动创建；端口删除且物质仍未被用户接管时可安全清理。 */
  createdForPortId?: string;
};

export type TestDriverPortDirection = 'input' | 'output';

export type TestDriverPort = {
  /** 稳定端口身份；对应边保存在 edge.data.testPort.id。 */
  id: string;
  direction: TestDriverPortDirection;
  /** 每 1 份驱动、每周期的显示量；求解投影时按相连物质单位换成内部速率。 */
  amount: number;
};

export type TestDriverConfig = {
  schemaVersion: 1;
  name: string;
  /** true=驱动数量必须为整数；false=允许连续数量。 */
  discrete: boolean;
  ports: TestDriverPort[];
};

export type RadboltGeneratorConfig = {
  /** 发生器采样格的辐射强度（rads/周期，无上限）；长期产量按 rads/10 个/周期浮点累计。 */
  radiationRadsPerCycle?: number;
};

export type ManualGeneratorConfig = {
  /** 长期平均运行率，0-1；只描述稳态占空比，不建模电池启动阈值。 */
  utilization?: number;
};

export type RobotEnergyConfig = {
  battery?: 'reusable' | 'metal' | 'uranium';
  /** 飞寻机通电比例（包含待命）；扫扫固定采用标准昼夜估算，忽略旧充电比例。 */
  utilization?: number;
};

export type AlgaeHabitatConfig = {
  /** 有光时仅氧气产量 ×1.1。 */
  lit?: boolean;
  /** 所在环境可持续提供 CO₂ 时，额外吸收 0.3333333 g/s；关闭不影响氧气和污水。 */
  ambientCO2?: boolean;
};

export type DataMinerNodeConfig = {
  temperatureC?: number;
};

export type IceMachineNodeConfig = {
  /** Delivered Water temperature; throughput follows the fixed 80 kDTU/s cooling budget. */
  inputTemperatureC?: number;
  /** The in-game side-screen selection. Ice and Snow have the same SHC and throughput. */
  outputMaterialId?: 'Ice' | 'Snow';
};

export type SteamTurbineNodeConfig = {
  steamTempC?: number;
  openInlets?: number;
  steamTempEditedAt?: number;
};

export type ResearchReactorNodeConfig = {
  /** heat=把冷却通道抽象成 Heat；coolant=按入口水温反推水流并输出 400°C 蒸汽。 */
  mode?: 'heat' | 'coolant';
  /** 仅 coolant 模式使用；限制在当前 Water 的液态稳定温区。 */
  coolantInputTempC?: number;
};

export type GeothermalHeatPumpInputConfig = {
  /** 必须是当前物质表中的液体；同一配置内不重复。 */
  materialId?: string;
  /** 本批次的质量占比，归一化后参与计算。 */
  share?: number;
  /** 进入热泵时的温度。 */
  temperatureC?: number;
};

export type GeothermalHeatPumpNodeConfig = {
  /** 连接的地热排气口数量。 */
  ventCount?: 1 | 2 | 3;
  /** single 只显示一种液体；mixture 最多配置三种液体。 */
  inputMode?: 'single' | 'mixture';
  /** 入口混合物。缺省为 100% 95°C 水。 */
  inputs?: GeothermalHeatPumpInputConfig[];
};

export type GeneratorTuneConfig = {
  /** 是否持续维持「工程师的调整」；旧图缺省为关闭。 */
  enabled?: boolean;
  /** 安装微芯片的复制人机械属性；同时延长效果并提高安装速度。 */
  tunerMachinery?: number;
  /** 安装微芯片的发电机工作格是否有光（安装速度 +15%）；旧图缺省为无光。 */
  installerLit?: boolean;
};

export type PowerControlStationNodeConfig = {
  /** 在电控站制作微芯片的复制人机械属性。 */
  makerMachinery?: number;
  /** 电控站工作位置是否有光（光照工作速度 +15%）。 */
  makerLit?: boolean;
  /** 每枚微芯片消耗 5 kg 的具体固态精炼金属元素。 */
  materialId?: string;
};

export type FarmStationNodeConfig = {
  /** 制作微肥的复制人机械属性。 */
  makerMachinery?: number;
  /** 农业站工作位置是否有光（工作速度 +15%）。 */
  makerLit?: boolean;
};

/**
 * 通用人工配方的操作者条件。属性允许为负数（游戏中的特质/状态可能降低属性），
 * 最终工作速度由模型按 Workable.minimumAttributeMultiplier=0.5 封底。
 */
export type ManualWorkConfig = {
  attributeLevel?: number;
  lit?: boolean;
  inLaboratory?: boolean;
  studyToolsCount?: number;
  fabricatorSupport?: boolean;
};

export type LiquidTepidizerNodeConfig = {
  /** normal=960 W 常规模式；turbo=4000 W 高功率模式。旧图缺省按 normal 迁移。 */
  mode?: 'normal' | 'turbo';
};

export type HeatTransferNodeConfig = {
  /** 传热工质；液温调节器为液体，温度调节器为气体。字段名为兼容旧画布保留。 */
  coolantId?: string;
  /** 每台设备的长期平均工质流量。 */
  flowKgS?: number;
  /** 入口工质温度；气体温度调节器用它核算 1 K 下限和冷凝风险。 */
  inputTemperatureC?: number;
  /** full=满包间歇运行；continuous=小包连续运行，非零流量时保持铭牌功耗。 */
  packetMode?: 'full' | 'continuous';
  /** normal=同时核算冷端吸热与热端放热；ignore=不接入 Heat 平衡。 */
  heatMode?: 'normal' | 'ignore';
};

export type TemperatureChangeNodeConfig = {
  materialId?: string;
  flowGs?: number;
  fromC?: number;
  fromCMode?: 'manual' | 'fromHeat';
  toC?: number;
  toCMode?: 'manual' | 'fromHeat';
  heatSide?: 'input' | 'output';
  heatMode?: 'normal' | 'ignore';
  fromTempEditedAt?: number;
  toTempEditedAt?: number;
};

export type TransitionNodeConfig = {
  fromC?: number;
  fromCMode?: 'manual' | 'fromHeat';
  phaseC?: number;
  phaseCMode?: 'manual' | 'fromHeat';
  heatMode?: 'normal' | 'ignore';
  fromTempEditedAt?: number;
  phaseTempEditedAt?: number;
};

export type DuplicantWasteMode = 'none' | 'pee' | 'outhouse' | 'flush' | 'wall';
export type DuplicantWashMode = 'none' | 'basin' | 'sink' | 'sanitizer';
export type DuplicantShowerMode = 'none' | 'shower';
export type DuplicantWaterCoolerMode = 'none' | 'water' | 'milk' | 'ink';
export type DuplicantDrinkMode = 'none' | 'espresso' | 'soda' | 'juicer';
export type DuplicantSaunaMode = 'none' | 'sauna';
export type DuplicantHotTubMode = 'none' | 'hotTub';
export type DuplicantFacilityUseMode = 'calculated' | 'manual';
export type DuplicantAdjustableFacilityKind = U60RecreationKind | SpaceRacerKind | 'wash' | 'shower' | 'waterCooler' | 'drink' | 'sauna' | 'hotTub';
export type MinionModel = 'standard' | 'bionic';
export type MinionGarnishKind = 'none' | 'tableSalt' | 'caviar';
export type MinionGarnishConfig = {
  /** 餐桌只会激活一种佐料；鱼子酱与食盐不能作为同一次事件的叠加输入。 */
  kind?: MinionGarnishKind;
  /** calculated=按进餐/换电事件推导；manual=手填每周期餐桌事件数。 */
  frequencyMode?: DuplicantFacilityUseMode;
  /** 每位人物每周期触发餐桌佐料的次数；仅在 manual 模式生效，可为小数。 */
  usesPerCycle?: number;
};
export type MinionSharedFacilityKind = U60RecreationKind | SpaceRacerKind | 'wash' | 'waterCooler' | 'drink' | 'sauna' | 'hotTub';
export type MinionMedicineId = 'BasicBooster' | 'IntermediateBooster' | 'BasicRadPill' | 'BasicCure' | 'Antihistamine';
export type DuplicantFacilityUseConfig = {
  mode?: DuplicantFacilityUseMode;
  /** 每位人物每周期使用该类设施的人次；仅在 manual 模式生效，可为小数。 */
  usesPerCycle?: number;
  /** 娱乐设施是否位于娱乐室；缺省为 true。只影响 calculated 默认频率，手动值不变。 */
  inRecreationRoom?: boolean;
};

export type MinionMedicineUseConfig = {
  enabled?: boolean;
  mode?: DuplicantFacilityUseMode;
  /** 每位人物每周期服用数量；仅在 manual 模式生效，可为小数。 */
  usesPerCycle?: number;
};

/**
 * 标准复制人与仿生人共用的医疗卫生、娱乐配置。
 *
 * 频次属于人物需求，而不是设施配方：娱乐室内按人物日程周期离散对齐 Buff 持续时间，
 * 娱乐室外按每次休息都可能使用一次；洗手按人物日程周期决定。设施目录只保存“每次使用”的物质账本。
 */
export type MinionServicesConfig = {
  washMode?: DuplicantWashMode;
  waterCoolerMode?: DuplicantWaterCoolerMode;
  drinkMode?: DuplicantDrinkMode;
  drinkLit?: boolean;
  saunaMode?: DuplicantSaunaMode;
  saunaLit?: boolean;
  hotTubMode?: DuplicantHotTubMode;
  hotTubLit?: boolean;
  hotTubOccupancy?: number;
  /** 开启后按行为事件消耗 1 次/周期·人的“蚋虱叮咬”；标准与仿生人频率相同。 */
  receiveBites?: boolean;
  facilityUses?: Partial<Record<MinionSharedFacilityKind, DuplicantFacilityUseConfig>>;
  u60Recreation?: Partial<Record<U60RecreationKind | SpaceRacerKind, boolean>>;
  medicines?: Partial<Record<MinionMedicineId, MinionMedicineUseConfig>>;
};

/** 独立复制人设施节点上的运行条件。 */
export type DuplicantFacilityRuntimeConfig = {
  /** 2 = 节点规模按“总服务人次/周期”解释；旧画布缺省值会在载入时迁移。 */
  serviceScaleVersion?: 2;
  spaceRacerTurbo?: boolean;
  lit?: boolean;       // 工作格有光：游戏原生“明亮的工作区”，使用速度 +15%
  occupancy?: number; // 平均同时使用人数；目前只用于最多容纳 4 人的热水浴缸
  useMode?: DuplicantFacilityUseMode;
  usesPerCycle?: number; // 每位复制人每周期使用人次；排泄设施始终忽略该字段并固定为 1
  /** 决定“按模型”频次：标准复制人最短 1 周期，仿生人最短 3 周期。 */
  minionModel?: MinionModel;
};

export type AtmoSuitDurabilitySetting =
  | 'indestructible'
  | 'reinforced'
  | 'default'
  | 'flimsy'
  | 'threadbare';

/** 标准复制人穿睡衣入睡时生产梦境日志的日程配置。 */
export type DuplicantPajamaDreamingConfig = {
  /** 睡衣做梦是可选模块；关闭时不产生梦境日志。 */
  enabled?: boolean;
  /** 每周期安排的睡眠格数；一格 25 秒，游戏日程最多 24 格。 */
  sleepBlocksPerCycle?: number;
};

/** 标准复制人配置（存进 ProcessNodeData.duplicant）。食物/饥饿沿用顶层 foodIds/calorieSetting；这里建模卫生、气压服与有物质转化的娱乐设施。 */
export type DuplicantTraitId = 'DiversLung' | 'MouthBreather' | 'DeeperDiversLungs' | 'CalorieBurner' | 'Flatulence';
export type DuplicantConfig = {
  /** 各特质的实际人数；仅手动固定正整数总人数且配置有效时参与计算。 */
  traitCounts?: Partial<Record<DuplicantTraitId, number>>;
  /** 持续直接呼吸污染氧，替换氧气输入并按肺部不适全覆盖计算；默认关闭。 */
  pollutedOxygen?: boolean;
  /** 有效餐桌上的佐料；标准复制人按进餐事件消耗。 */
  garnish?: MinionGarnishConfig;
  /** 一周期内平均穿戴气压服的时间百分比，0..100；大于 0 时消费“修复气压服”次数。 */
  atmoSuitWearPercent?: number;
  /** 世界生成设置中的太空服耐久档；DLC 默认 default，本体默认 indestructible。 */
  atmoSuitDurabilitySetting?: AtmoSuitDurabilitySetting;
  /** 是否拥有“太空服持久性训练”：气压服磨损降低 25%。 */
  atmoSuitSustainabilityTraining?: boolean;
  /** 穿睡衣睡觉并按累计有效睡眠时间生产梦境日志。 */
  pajamaDreaming?: DuplicantPajamaDreamingConfig;
  wasteMode?: DuplicantWasteMode; // none=不建模；pee=直接排污染水；其余=输出对应厕所使用事件
  showerMode?: DuplicantShowerMode; // none=不建模；shower=消耗普通 ShowerUse 使用资源
  /** 复制人、仿生人共用的医疗卫生与娱乐配置。 */
  services?: MinionServicesConfig;
  /** @deprecated 旧画布兼容；归一化后镜像到 services。 */
  washMode?: DuplicantWashMode;
  /** @deprecated 旧画布兼容；归一化后镜像到 services。 */
  waterCoolerMode?: DuplicantWaterCoolerMode; // 饮水机饮品来源
  /** @deprecated 旧画布兼容；归一化后镜像到 services。 */
  drinkMode?: DuplicantDrinkMode;             // 咖啡/汽水/榨汁共享饮品娱乐锁定，三选一
  /** @deprecated 旧画布兼容；归一化后镜像到 services。 */
  drinkLit?: boolean;                         // 饮品娱乐设施工作格有光（使用速度 +15%）
  /** @deprecated 旧画布兼容；归一化后镜像到 services。 */
  saunaMode?: DuplicantSaunaMode;             // 桑拿房
  /** @deprecated 旧画布兼容；归一化后镜像到 services。 */
  saunaLit?: boolean;                         // 桑拿房工作格有光（使用速度 +15%）
  /** @deprecated 旧画布兼容；归一化后镜像到 services。 */
  hotTubMode?: DuplicantHotTubMode;           // 热水浴缸
  /** @deprecated 旧画布兼容；归一化后镜像到 services。 */
  hotTubLit?: boolean;                        // 热水浴缸工作格有光（使用速度 +15%）
  /** @deprecated 旧画布兼容；归一化后镜像到 services。 */
  hotTubOccupancy?: number;                   // 热水浴缸平均同时使用人数 1..4；整栋建筑的功率/漂白石由多人分摊
  /** @deprecated 旧画布兼容；共享设施频次已迁入 services.facilityUses。 */
  facilityUses?: Partial<Record<DuplicantAdjustableFacilityKind, DuplicantFacilityUseConfig>>;
};

/** 植物种植配置（存进 ProcessNodeData.plant）。语义/公式见 src/data/plantModel.ts。
 *  野生 = ×0.25 速度且**无浇水/施肥输入**（食肉植物例外，猎物输入照旧）；变异=不育(无种子)。 */
/** 历史生物热流配置，保留已有画布的普通 Heat 端口。 */
export type BiologicalTemperatureConfig = {
  enabled: boolean;
  mode: 'rough' | 'precise';
  fromC: number;
  toC: number;
  environmentId: string;
  environmentC: number;
  /** 植物不会因收获而重置体温；此处是用户明确设定的整株更新间隔。 */
  replacementCycles: number;
  /** 恒温接触格质量，气体默认 1 kg，液体默认该物质的标准格质量。 */
  cellMassKg: number;
};

export type BiologicalHeatEstimateConfig = {
  enabled: boolean;
  mediumId: string;
  environmentC: number;
  adult: boolean;
  juvenile: boolean;
  products: string[];
};

export type PlantConfig = {
  temperature?: BiologicalTemperatureConfig;
  fractional?: boolean;                                  // 是否允许小数株数；缺省/false=整数，true=按实际供需连续计算
  wild: boolean;                                          // 野生(true, ×0.25 速度、无输入) / 人工培育(false)
  mutation?: string | null;                              // 变异 id（null=原种）：改产量/成熟速度/施肥/副产，且变异=不育
  heatMode?: 'normal' | 'ignore';                        // 带 Heat 输入的植物是否接入热量平衡；缺省考虑
  irrigationEls?: string[];                              // 灌溉液体选择(多灌溉植物如管虫:污染浓盐水/浓盐水 = 同格只能一种液体→互斥可选)。缺省=首条;多选→数组顺序表达溢出优先级。见 plantModel/store-bridge
  farmStation?: boolean;                                 // 农业站「农夫之触」+100% 生长
  farmStationFarmingLevel?: number;                      // 施加微肥者的农业属性：延长农夫之触持续时间；与收获者的掉种等级分开
  pollination?: 'sweetle' | 'grubgrub' | 'mimika' | null; // 授粉增速：甜素甲虫+5%/虫果果虫(Grubgrub)+50%/拟蛾+25%（三选一，与农业站可叠；乔木树按有效分枝计目标；供给链见 plantModel POLLINATORS）
  provideTending?: boolean;                              // 是否输出自身可提供的照料次数；拟芽中与产物去向独立，缺省=true
  mimikaOutput?: 'live' | 'seed';                        // 拟芽产物：拟蛾 / 拟种；缺省=seed
  /** @deprecated 仅用于读取旧画布；运行时忽略并按完整授粉处理，store 载入迁移会删除。 */
  pollinationCoverage?: number;
  considerSeeds?: boolean;                               // 考虑种子收益（默认关；人工收割或支持 CropPicked 的自然掉落且非变异；作物本身是种子时不额外双算）
  farmingLevel?: number;                                 // 人工收获者耕种等级 → 种子概率 min(1, 0.1+0.033×等级)；自然掉落固定基础10%
  considerShell?: boolean;                               // 考虑植物外壳（默认关；需「改良耕种 II」，仅部分植物有）
  /** @deprecated 旧授粉联系模型字段；运行时忽略，供需直接由普通照料资源表达。 */
  considerPollinator?: boolean;
  output?: 'crop' | 'growth';                            // 输出：'crop'=收割产物(默认)；'growth'=输出生长度(禁用收获)→产食物材料{plantId}喂小动物，余量经「自然掉落」驱动边转作物
  harvestMode?: 'manual' | 'natural';                    // 作物收获：成熟后立即人工收割(默认) / 等待游戏内 OldAge 后自然掉落；部分特殊植物固定或不支持
  prey?: string;                                         // 食肉植物专用：选定捕食的活体小动物实体 id（露饵花=飞行类/捕草=陆地类，一对一）。空=未选→无产出。见 liveCritter.carnivorePreyFor
  /** @deprecated 旧画布兼容；归一化后镜像到 harvestMode。 */
  seaTreeMode?: 'harvest' | 'release';                   // 塔藻旧专用字段
  seaTreeBranches?: number;                              // 塔藻专用：有效枝杈数 1-8；水肥按根消耗，农业站按枝杈消耗
  oxyCoralLit?: boolean;                                 // 烟囱珊瑚专用：顶部 3 格最高光照是否达到 2500 lux；缺省=true
  oxyCoralLitFraction?: number;                          // 烟囱珊瑚专用：平均每周期光照充足的时间占比 0-1；缺省=1
  wheezewortGasId?: string;                              // 冰息萝卜专用：被降温的环境气体；缺省=Oxygen
  spaceTreeMode?: 'nectar' | 'seal' | 'wood';             // 糖心树专用：产花蜜 / 喂栓角海豹 / 收木材
  spaceTreeBranches?: number;                             // 糖心树专用：有效枝杈数 1-5
  spaceTreeLux?: number;                                  // 糖心树专用：枝杈光照；<300 停，10000 满速
  forestTreeBranches?: number;                             // 乔木树专用：有效分枝数 1-5；水肥按主干消耗，不随分枝数增加
  vineBranches?: number;                                   // 漫殖藤主干专用：有效藤蔓数 0-24；主干用水固定，每根藤蔓独立产果/受照料
  /** @deprecated 旧画布兼容；归一化后镜像到 harvestMode。 */
  vineMode?: 'harvest' | 'drop';                           // 漫殖藤旧专用字段
};

/** 试验体52B配置（存进 ProcessNodeData.sapTree）。
 *  全游戏固定 1 棵：节点数量不可调，按一棵的完整进食量运行；食物可多选，UI 用 foodIds 顺序表达溢出优先级。 */
export type SapTreeConfig = {
  /** 多选食物：每种食物一条配方；数组顺序同时是溢出优先级。 */
  foodIds?: string[];
};

/** 仿生人（Bionic Duplicant，仿生增强包 DLC）配置（存进 ProcessNodeData.bionic）。语义/公式见 processes.bionicPorts。
 *  反编译校准：耗氧 0.1kg/s(不产 CO₂、不排污水)；满载耗电 200W=120kJ/周期=1 块移动电源/周期；
 *  润滑耗油 1/30kg/s=20kg/周期 → 产等量粘渣油(LiquidGunk,1:1)。关闭润滑则不耗油、不产粘渣油。 */
export type BionicConfig = {
  /** 有效餐桌上的佐料；仿生人按移动电源更换事件消耗。 */
  garnish?: MinionGarnishConfig;
  battery: 'reusable' | 'metal' | 'uranium';   // 电池：复用移动电源(满后出空电池) / 金属移动电源(一次性) / 铀矿移动电源(一次性)
  lubricated: boolean;                          // 是否润滑（关→不耗润滑剂、不产粘渣油）
  lubricant: 'CrudeOil' | 'PhytoOil' | 'LubricationStick' | 'TallowLubricationStick'; // 润滑剂来源（液油 20kg/周期 或 齿轮膏 0.25 根/周期）
  power?: string;                               // 「耗电」难度 id（BionicPowerUse：模拟机/节能/默认/费电/电老虎），缩放电池消耗。缺省 = 'default'(×1)
  /** 每周期实际处于 BionicBedTime 碎片整理状态的秒数；0=不计自产微芯片，范围 0..600。 */
  microchipBedtimeSeconds?: number;
  /** 停用碎片整理时保留上一次的非零时长，重新启用后恢复；不参与端口计算。 */
  microchipLastBedtimeSeconds?: number;
  /** 复制人、仿生人共用的医疗卫生与娱乐配置。 */
  services?: MinionServicesConfig;
};

/** 小动物牧场配置（存进 ProcessNodeData.critter）。语义/公式见 src/data/critterModel.ts。
 *  统一产出 产物+蛋+肉（无收获勾选）：蛋的去向由下游转化节点决定；肉=养殖群自身老死掉落。 */
export type CritterConfig = {
  temperature?: BiologicalTemperatureConfig;
  /** 幸福度输入方式。缺省=fixed，兼容旧画布。 */
  happinessMode?: 'fixed' | 'cycle';
  /** 变化模式下循环重复的幸福度区间；各段时长之和即循环时长。 */
  happinessCycle?: CritterHappinessCycleConfig;
  tame: boolean;                                          // 驯化(true) / 野生(false)
  fed: boolean;                                           // 是否喂食（决定 吃料/产物 是否存在）
  happiness: number;                                      // 幸福度（用户填，含小数）
  rancherHusbandry?: number;                              // 执行梳理/剪毛/挤奶的复制人畜牧属性；未填写时默认 20，仅影响站台劳动负荷
  /** 选定食物：每种食物一条配方；数组顺序同时是溢出优先级。显式 [] 表示不喂。 */
  foodIds?: string[];
  replenish: 'adult' | 'baby' | 'egg';                    // 补充方式：成年 / 幼崽 / 蛋；数量表示完整生命周期总数，蛋/幼崽/成年按驻留时间分摊
  incubator?: boolean;                                   // 补充蛋时是否用孵化器+摇篮曲（孵化×5）；耗电/发热忽略，默认 false=自然孵化
  fractional?: boolean;                                  // 台数允许小数（动态种群）。缺省=自动:净蛋为负(种群靠外部蛋输入补充、数量随蛋速率浮动)→小数;否则整数(建造的固定群)。true=强制小数 / false=强制整数。见 store-bridge discrete
  feeder?: 'milk' | 'ink';                                // 小动物直饮器：喂咸乳/鱿鱼墨汁改善心情，5kg/周期/只消耗
  milked?: boolean;                                       // 挤奶站：仅可挤物种(海牛/鱿/海马)。卡路里型→加固定产物端口;海马(繁殖力型)→繁殖力转卵浆(保留1蛋)。见 critterModel MILKABLE
  considerMorphs?: boolean;                               // 是否考虑变异（默认关）：开→驯化按权重拆出变种蛋副产 + 非稳态饲料警告 + 野生混合提示
  /** 变种蛋概率覆盖，按蛋 ID 存储 0..1；{} 表示跟随默认值，仅在 considerMorphs 开启时参与计算。 */
  eggChanceOverrides?: Record<string, number>;
  /** 从照料资源路径派生；导入与图结构变化时重新计算，不能以此字段伪造照料对象。 */
  sweetleTendingGrubfruit?: boolean;
  deathProduct?: 'meat' | 'live';                         // 【进阶】死亡产物（活体食材物种）：肉(默认·老死掉肉) / 活体(活取→活体X，喂食肉小动物/植物或屠宰；保留全程剪毛)
  eggSelfLoop?: boolean;                                  // 【进阶】是否考虑蛋自循环（默认 true=净额）：false→本体蛋全产出(输出)+全补充(输入)两条边，不抵消
  cullAtCycles?: number;                                  // 处死年龄（成体周期上限）：缩短占栏→死亡率=1/它、截断下蛋/剪毛窗口。空=自然(老死/饿死)。建模「提前处死」流(喂一口剪毛即杀/摸一次取蛋)
  shear?: boolean;                                        // 是否剪毛（仅可剪毛物种；默认开）：按初始成长度+生长周期算窗口内剪毛次数 → 产芦苇纤维/塑料/羽毛/铁矿等
  shearGrowth?: 'optimal' | 'stunted';                    // 珍馐田鼠刺毛：适温食物 70–80°C（正常）/非适温（生长速度×0.2）
  habitat?: 'liquid' | 'dryland';                        // 栖息（仅缓螺）：泡液=粘蛋白基础15kg/周期;干地=+15(→30,但会脱水需补水)。默认泡液
  crabWoodMoltCell?: 'nonEthanol' | 'ethanol';            // 脱壳所在格（仅木壳蟹）：非乙醇格可周期脱壳；乙醇格阻止脱壳。默认非乙醇
  spaceAccess?: boolean;                                  // 太空视野（仅海牛族）：陨石繁殖需暴露太空(ExposedToSunlight)。默认 true；false=无视野(Moo-ted)→满100%也不召唤陨石→不繁殖
  provideTending?: boolean;                               // 甜素甲虫/虫果果虫是否输出照料次数；缺省=false
  provideBites?: boolean;                                 // 蚋虱是否输出叮咬次数；开启即获得满额繁殖加成 ×2.25；缺省=false
  receiveBites?: boolean;                                 // 是否消耗蚋虱叮咬；开启时每只需 2 次/周期且幸福度 −1；缺省=false
  princeNearby?: boolean;                                 // 邻近贵族飞鱼（仅 Puft 族）：作为本节点开关；同房间有活贵族 → 纯繁殖自身，否则空窗态产贵族蛋+补自身蛋
  /** @deprecated 旧联系边画布兼容；新节点使用 provideBites。 */
  biteBreedBoost?: number;                                // 旧蚋虱端叮咬覆盖率(0-1)→繁殖 R ×(1+1.25×覆盖率)
  /** @deprecated 旧联系边画布兼容；新节点使用 receiveBites。 */
  biteHappyDelta?: number;                                // 旧被叮目标端幸福惩罚
  beeHiveMode?: 'uranium' | 'live';                       // 辐射蜂巢专用：铀矿→浓缩铀 / 输出活体辐射蜂
  beeHiveOutput?: 'baby' | 'adult';                       // 辐射蜂巢活体输出：幼虫 / 成蜂
  chameleonChlorineEnabled?: boolean;                     // 逸蜥专用：允许排出次级氯气；默认 true，关闭表示所在格过压使排放失败
  pacuCleanerPurificationEnabled?: boolean;               // 大嘴鱼专用：是否启用独立的 0.2kg/s 污水净化；默认 false

  /** 幸福度构成（二合一计算器勾选项）。happiness = computeHappiness(本配置)：各项加总 + 驯化−1 + 特制食物+2 + 直饮器+5/+3。 */
  happyMods?: {
    groomed?: boolean;    // 梳理(照料站) +5
    condo?: boolean;      // 小动物公寓 +1
    freshAir?: boolean;   // 呼吸新鲜空气 +2
    crowdedOver?: number; // 拥挤：超出房间容量的只数 → −该数
    tempBad?: boolean;    // 体温不适 −1
    tempDeadly?: boolean; // 致命体温 −2
    manual?: number;      // 其它未列出的手动微调
  };
};

export type CritterHappinessCycleSegment = {
  id: string;
  /** 本段持续秒数；只接受正数。 */
  durationSeconds: number;
  /** 本段的实际幸福度，直接参与状态、代谢与繁殖计算。 */
  happiness: number;
  /**
   * 本段允许小动物开始使用的幸福设施/资源。缺少某一项表示该段未明确允许；
   * 整个循环都没有配置某项时，已启用的全局设施按全时段可用处理。
   */
  allowedUses?: Partial<Record<CritterHappinessCycleUse, boolean>>;
  /** 旧版自定义区间名称；保留用于兼容已有存档，当前界面不再显示或编辑。 */
  label?: string;
};

/** 变化幸福度中可按时间段限制使用的设施与资源。 */
export type CritterHappinessCycleUse = 'groomed' | 'condo' | 'milk' | 'ink' | 'freshAir';

export type CritterHappinessCycleConfig = {
  schemaVersion: 1;
  segments: CritterHappinessCycleSegment[];
};

// 外部流不再是独立节点，已折叠进 MaterialNodeData.externalPort（见上）。

/** 画布与配置面板的派生视图；不作为系统存档或求解实体源。 */
export type FoldSubgraph = {
  nodes: import('@xyflow/react').Node<AppNodeData>[];
  edges: import('@xyflow/react').Edge[];
  /** 端口引用的外层物质 id，用于生成本图层的边界显示。 */
  boundaryNodeIds: string[];
  /** 派生视图携带的稳定端口绑定；真实数据由 systems/systemGraph 的唯一实体持有。 */
  ports?: import('./systems/systemGraph').SystemPortBinding[];
};

export type FoldNameMode = 'default' | 'custom';

// 系统卡片的兼容显示类型(见 docs/fold-model.md)。真实系统实体使用 SystemInstanceData，
//  subgraph 由唯一源图与端口绑定投影，只承载当前画布显示和编辑适配。
export type FoldNodeData = {
  kind: 'group';
  /** 持久化名称；内置默认名按 systemOrigin.templateId 在展示层派生，自定义名原样保存。 */
  name: string;
  /** 普通整合驱动的默认名随界面语言派生；主动改名后固定为 custom。 */
  foldNameMode?: FoldNameMode;
  subgraph: FoldSubgraph;
  /** 仅控制折叠卡片摘要；内部节点仍参与求解、仍可在详情与画中画中配置。 */
  canvasHiddenNodeIds?: string[];
  /** 内置系统实例的来源与初始内容指纹；用户自建/另存后的系统不保留此标记。 */
  systemOrigin?: {
    source: 'builtin';
    templateId: string;
    baselineRevision: string;
    /** 默认名随界面语言派生；用户主动改名后固定为 custom，不再自动翻译。 */
    nameMode?: 'default' | 'custom';
  };
};

// 管线不再是独立节点 —— 已折叠进 MaterialNodeData.externalPort 的 {mode:'pool'} 兼容变体。
/** @deprecated 仅用于读取并迁移旧的独立温度插件草稿；新图使用生物 temperature 配置。 */
export type ThermalPluginConfig = {
  mode: 'temperature' | 'exchange' | 'lifetime';
  fromC: number;
  toC: number;
  durationCycles: number;
  body: { massKg?: number; specificHeat?: number; conductivity?: number };
  environment: { materialId: string; temperatureC: number; cellMassKg: number };
};
export type ThermalPluginNodeData = {
  kind: 'plugin';
  pluginType: 'thermal';
  config: ThermalPluginConfig;
};
export type AppNodeData = MaterialNodeData | ProcessNodeData | FoldNodeData | ThermalPluginNodeData;
