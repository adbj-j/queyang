import { automaticBatchSupportForEntity, automaticBatchSupportOf } from './data/automaticBatchSupport';
import { SPACE_RACER_NORMAL_USE_ID, SPACE_RACER_TURBO, U60_RECREATION, u60RecreationByProcessId } from './data/u60Recreation';
import { isRetiredBiologicalHeatEdge, markRetiredBiologicalHeatEdges } from './data/retiredBiologicalHeat';
import { materialSettlementContext } from './utils/materialSettlementContext';
import { withoutLegacyBuildingMode } from './utils/processQuantity';
import { migrateLegacyThermalPlugins } from './data/migrateLegacyThermalPlugins';
import { normalizedCritterEggOverrides, supportsCritterEggChances } from './data/critterEggChances';
import { sweetlesTendingGrubfruit } from './data/critterTendingContext';
import { isRobotEnergyProcess, normalizeRobotEnergyConfig, robotEnergyStats } from './data/robotEnergyModel';
import { DATA_MINER_ID, DATA_MINER_PROCESS_ID, DEFAULT_DATA_MINER_CONFIG, dataMinerPorts, normalizeDataMinerConfig } from './data/dataMinerModel';
import { defaultRocketConfig, normalizeRocketConfig, rocketPorts, type RocketConfig } from './data/rocketModel';
import { orderRocketModules } from './data/rocketAssembly';
import { resolveRocketPropellants, rocketOxidizerStorage } from './data/rocketEngineModels';
import { isRocketProcessId, isRocketTravelMaterialId } from './data/rocketIdentity';
import { create } from 'zustand';
import { isProcessPortIgnored, processPortKey } from './processPortState';
import type { IgnoredProcessPort } from './types';
import { projectProcessNodeProviderPorts } from './calculation/integration/providerProjection';
import {
  applySystemGraphSolution, applySystemGraphTopologySolution, compileSystemGraph, projectSystemGraph,
  snapshotSystemGraph, systemSourceFromView, type SystemSourceGraph,
} from './systems/systemGraph';
import { createJSONStorage, persist, type StateStorage } from 'zustand/middleware';
import { readCanvasCache } from './persistence/canvasStorageKey';
import { foldSystemGraph, unfoldSystemGraph, promoteSystemOpenMaterials, remapSystemMaterialPorts, systemMaterialOwnerDepth, pruneDetachedSystemPorts } from './systems/systemGraphEdits';
import { repairSystemEdgeCopies } from './persistence/repairSystemEdgeCopies';
import {
  applyNodeChanges,
  applyEdgeChanges,
  addEdge,
  type Node,
  type Edge,
  type OnNodesChange,
  type OnEdgesChange,
  type OnConnect,
  type XYPosition,
} from '@xyflow/react';
import type { DataMinerNodeConfig, AlgaeHabitatConfig, AppNodeData, BionicConfig, CritterConfig, DuplicantConfig, DuplicantFacilityRuntimeConfig, FarmStationNodeConfig, FoldNodeData, FoldSubgraph, GeneratorTuneConfig, GeothermalHeatPumpNodeConfig, GeyserConfig, HeatTransferNodeConfig, IceMachineNodeConfig, ItemMaterialBinding, Library, LiquidTepidizerNodeConfig, ManualGeneratorConfig, RobotEnergyConfig, ManualWorkConfig, MaterialExternalPort, MaterialNodeData, MaterialTemperatureConfig, MinionModel, MinionServicesConfig, PlantConfig, PowerControlStationNodeConfig, ProcessNodeData, RadboltGeneratorConfig, ResearchReactorNodeConfig, SapTreeConfig, SteamTurbineNodeConfig, TemperatureChangeNodeConfig, TestDriverPortDirection, TransitionNodeConfig } from './types';
import {
  normalizeTemperatureVariableName,
  temperatureNodeEquationKey,
  temperatureVariableEquationKey,
  temperatureVariablesOf,
  validTemperatureVariableRef,
} from './temperatureVariables';
import { library as defaultLibrary } from './data/library';
import {
  processById, processRecipeCanJoinProcess, defaultCritterConfigForProcess, recipeIdsOf, recipeOrderOf, compactRecipeOrder, bionicPorts, DEFAULT_BIONIC_CONFIG,
  DEFAULT_DUPLICANT_CONFIG, duplicantFacilityByProcessId, duplicantFacilityUseSettingForKind,
  DUPLICANT_FACILITY_KINDS, DUPLICANT_ADJUSTABLE_FACILITY_KINDS, DUPLICANT_FACILITY_KIND_LABEL, duplicantFacilityIdForKind,
  duplicantFacilityPorts, normalizeHotTubOccupancy,
  duplicantFacilityCalculatedUsesPerCycle, duplicantFacilityUsesPerCycle, normalizeDuplicantFacilityUsesPerCycle,
  forkShortOf, DRIVER_TRANSFORMS, REEF_GENERATOR_PROCESS_ID, SMOKER_ID, isServiceVisitProcess, processScaleUnitLabel,
  driverTransformOutputs,
  type Process, type ProcPort, type DriverTransform, type DuplicantFacilityKind,
} from './data/processes';
import {
  MINION_SHARED_FACILITY_KINDS,
  minionServicesFromBionic,
  minionServicesFromDuplicant,
  mirrorMinionServicesIntoDuplicant,
  normalizeMinionServicesConfig,
} from './data/minionServicesModel';
import {
  normalizeAtmoSuitDurabilitySetting,
  normalizeAtmoSuitWearPercent,
} from './data/atmoSuitWearModel';
import { normalizeMinionGarnishConfig } from './data/minionGarnishModel';
import { normalizePajamaDreamingConfig } from './data/duplicantDreamJournalModel';
import { fixedDuplicantPopulation, normalizeDuplicantTraitCounts } from './data/duplicantTraitsModel';
import {
  critterPorts,
  critterFoodIds,
  DEFAULT_CRITTER_CONFIG,
  computeHappiness,
  MILKABLE,
  isPuft,
  isPuftPrince,
  isChameleon,
  isPacuCleaner,
  normalizeCritterSpecialConfig,
} from './data/critterModel';
import { plantPorts, plantIrrigationEls, naturalDropRatio, plantSupportsNaturalCropDrop, plantAllowsMutation, plantAllowsFarmStationForConfig, normalizePlantPollination, normalizeMimikaLifecycleConfig, normalizeOxyCoralLitFraction, plantHarvestModeOf, isOxyCoralPlant, isWheezewortPlant, isSpaceTreePlant, isVineMotherPlant, isSeaTreePlant, clampVineBranches, DEFAULT_PLANT_CONFIG } from './data/plantModel';
import { DEFAULT_SAP_TREE_CONFIG, SAP_TREE_ID, sapTreePorts } from './data/sapTreeModel';
import {
  DEFAULT_RADBOLT_GENERATOR_CONFIG,
  RADBOLT_GENERATOR_ID,
  RADBOLT_GENERATOR_PROCESS_ID,
  normalizeRadboltGeneratorConfig,
  radboltGeneratorPorts,
} from './data/radboltModel';
import {
  DEFAULT_MANUAL_GENERATOR_CONFIG,
  MANUAL_GENERATOR_ID,
  MANUAL_GENERATOR_PROCESS_ID,
  normalizeManualGeneratorConfig,
} from './data/manualGeneratorModel';
import {
  DEFAULT_ICE_MACHINE_NODE_CONFIG,
  ICE_MACHINE_ID,
  ICE_MACHINE_PROCESS_ID,
  ICE_MACHINE_TARGET_TEMPERATURE_C,
  iceMachineNodePorts,
  normalizeIceMachineNodeConfig,
} from './data/iceMachineModel';
import { foods, nameOf, perCycle, perCycleLabel, flowLabel, flowDisplayValue, flowUnitWord, flowUnitLabel, flowToGs, geysers, geyserPorts, normalizeGeyserConfig } from './data/database';
import {
  isTestMaterialId,
  isValidTestDriverAmount,
  normalizeTestDriverConfig,
  normalizeTestMaterialConfig,
  normalizeTestNodeName,
  processNodeDisplayName,
  TEST_DRIVER_MAX_PORTS,
  TEST_DRIVER_PROCESS_ID,
  TEST_NODE_SCHEMA_VERSION,
  testMaterialIdForNode,
  type TestPortEdgeData,
} from './data/testNodes';
import { generatorTuneMaintenanceDriverId, storeToLinear } from './solver/store-bridge';
import { solveIntMinMax, certifyZeroBreakpointImports, solveLinear as solveDenseLinear, type EdgeResult, type Graph, type SolveResult } from './solver/linsolve';
import { mergeIndeterminateReasons, type IndeterminateReason } from './solver/determination';
import {
  createLinearComponentSolveCache,
  linearComponentSolveCacheKey,
  partitionLinearGraph,
  type LinearComponentSolveCache,
} from './solver/component-solve';
import {
  cancelSolveGraphWorker,
  solveGraphInWorker,
  SolveGraphWorkerCancelledError,
} from './solver/solveGraphWorkerClient';
import { solveInputKey } from './solver/solveInputKey';
import { materialSettlement, supportsMaterialSurplusPolicy, withDefaultMaterialSurplusPolicy } from './utils/materialSurplusPolicy';
import { withDefaultTerminalInputSettlements } from './utils/defaultTerminalInputSettlements';
import type { MaterialSettlement, MaterialSurplusPolicy } from './types';
import { analyzeSolverConflict } from './solver/diagnostics/analyzeSolverConflict';
import { diagnosticNodeLocation, selectDiagnosticNode } from './diagnostics/nodeInspection';
import { analyzeZeroCycles } from './solver/diagnostics/analyzeZeroCycles';
import {
  ambiguousProcessPortDiagnostics,
  findAmbiguousProcessPorts,
  isIgnoredLinearFlowEdge,
  type AmbiguousProcessPortIssue,
} from './solver/diagnostics/analyzeTopology';
import { stronglyConnectedComponents } from './solver/diagnostics/stronglyConnected';
import type { AppDiagnostic } from './diagnostics/types';
import { runtimeT } from './i18n/runtime';
import { activeLocale } from './i18n';
import { diagnosticRemedyNotice } from './diagnostics/remedyNotice';
import { fixedMaterialTemperatureFromProducers, materialHasThermalTemperatureContext, materialStateTemperature } from './utils/temperatureSource';
import { isMeaningfulEdgePriority } from './priorityRules';
import { visibleMaterialInterfaceDirections } from './materialInterfaces';
import { supportsFoldSystemInterfaceDirection } from './foldSystemInterfaces';
import {
  facilityUseMaterialId,
  GRUBGRUB_TENDING_ID,
  MIMIKA_TENDING_ID,
  MOSQUITO_BITE_ID,
  SWEETLE_TENDING_ID,
} from './data/virtualResources';
import {
  builtinSystemDefaultNames,
  builtinSystemDefaultName,
  builtinSystemTemplateForDefaultName,
  integratedDriverDefaultName,
  localizedSystemNodeName,
  SYSTEM_TEMPLATES,
  matchesSystemPublicPort,
  type SystemTemplateId,
} from './data/systemTemplates';
import {
  heatTransferNodePorts,
  liquidTepidizerNodePorts,
  normalizeLiquidTepidizerNodeConfig,
  normalizeHeatTransferNodeConfig,
  normalizeSteamTurbineNodeConfig,
  normalizeTemperatureChangeNodeConfig,
  normalizeTransitionNodeConfig,
  defaultTransitionHeatMode,
  clampMaterialTemperatureC,
  materialTemperatureRangeC,
  specificHeatCapacityOf,
  hasEffectiveTransitionPhaseC,
  hasTemperatureChangeFromC,
  hasTemperatureChangeToC,
  hasTransitionFromC,
  isThermalConditionerEntityId,
  isTemperatureChangeProcessId,
  temperatureChangeProcessDirection,
  temperatureChangeDirectionMismatch,
  steamTurbineNodePorts,
  solveTemperatureChangeFromHeat,
  STEAM_TURBINE,
  TEMPERATURE_CHANGE,
  temperatureChangeNodePorts,
  transitionNodePorts,
  transitionThermalMaterialId,
} from './data/heatModel';
import { DEFAULT_LOGISTICS_PRIORITY, logisticsChannelMeta, normalizeLogisticsChannel } from './logisticsChannels';
import { normalizeTransportData, pendingTransportNodeIds, transportChannelOf, transportPoolKeyOf } from './transportGraph';
import {
  ALGAE_HABITAT_ID,
  ALGAE_HABITAT_PROCESS_ID,
  DEFAULT_ALGAE_HABITAT_CONFIG,
  algaeHabitatPorts,
  normalizeAlgaeHabitatConfig,
} from './data/algaeHabitatModel';
import {
  DEFAULT_RESEARCH_REACTOR_NODE_CONFIG,
  RESEARCH_REACTOR_ID,
  RESEARCH_REACTOR_PROCESS_ID,
  normalizeResearchReactorNodeConfig,
  researchReactorNodePorts,
} from './data/researchReactorModel';
import {
  DEFAULT_GEOTHERMAL_HEAT_PUMP_NODE_CONFIG,
  GEOTHERMAL_HEAT_PUMP_ID,
  GEOTHERMAL_HEAT_PUMP_PROCESS_ID,
  geothermalHeatPumpNodePorts,
  normalizeGeothermalHeatPumpNodeConfig,
} from './data/geothermalHeatPumpModel';
import {
  effectiveItemMaterialBinding,
  isMultiPrimaryElementItem,
  itemMaterialIdentityKey,
  itemPrimaryElementIds,
  itemPrimaryElementSpecs,
} from './data/itemPhaseModel';
import { locateGraphAtPath, type EdgeInspectionRef } from './explain/edgeCertificate';
import { driverEdgeGroup, driverOf, isDriverEdgeIgnored, setDriverPortPolicy } from './driverPortState';
import {
  bindCalculationEvidenceRefs,
  bindMissingCalculationEvidenceRefs,
  edgeCalculationEvidenceRef,
} from './calculation/integration/graphEvidence';
import {
  materialCapabilityPortMatchesItemMaterial,
  materialCapabilityTargetState,
  type MaterialPlacementIntent,
} from './calculation/capabilities/materialCapabilities';
import { applyMaterialPlacementProviderConfig } from './calculation/capabilities/materialPlacementAdapters';
import { projectDesiredPortRatesFromProvider, uniqueProviderPortRate } from './calculation/integration/providerProjection';
import {
  normalizedPortPercentage,
  normalizedRatioBasisForMaterial,
  processPortCoefficientLabel,
} from './calculation/integration/edgeDisplayPolicy';
import { duplicantFoodIdsOf, projectDuplicantProviderMaterialPorts } from './calculation/providers/duplicant';
import {
  POWER_CONTROL_STATION_ENTITY_ID,
  POWER_STATION_TOOLS_MATERIAL_ID,
  isPowerTinkerableGenerator,
  normalizeGeneratorTuneConfig,
  normalizePowerControlStationConfig,
  powerControlStationProcessId,
  powerControlStationStats,
} from './data/generatorTuneModel';
import { OXYLITE_REFINERY_ID, OXYLITE_REFINERY_RECIPE_ID } from './data/oxyliteRefineryModel';
import {
  effectiveManualRecipePorts,
  manualWorkProfileOf,
  normalizeManualWorkConfig,
  sameManualWorkConfig,
} from './data/manualFabricatorModel';
import {
  DEFAULT_FARM_STATION_CONFIG,
  FARM_STATION_ENTITY_ID,
  FARM_STATION_FERTILIZER_MATERIAL_ID,
  FARM_STATION_PROCESS_ID,
  farmStationStats,
  normalizeFarmStationConfig,
} from './data/farmStationModel';
import { FARM_STATION_TOOLS_MATERIAL_ID } from './data/specialMaterials';
import {
  FERTILIZER_MAKER_ENTITY_ID,
  FERTILIZER_MAKER_PROCESS_ID,
} from './data/fertilizerMakerModel';
import { OIL_WELL_PROCESS_ID } from './data/oilWellModel';
import { fluidPumpSpecForProcessId } from './data/fluidPumpModel';
import {
  FALLBACK_SYSTEM_ICON,
  foldSystemContentRevision,
  instantiateUserSystem,
  isUserSystemTemplateCandidate,
  snapshotUserSystem,
  withBuiltinSystemOrigin,
  type UserSystemTemplate,
} from './data/userSystemTemplates';
import { migrateLegacySystemGraph } from './systems/migrateLegacySystemGraph';
import {
  CANVAS_FILE_FORMAT,
  CanvasDocumentError,
  CANVAS_FILE_LEGACY_FOLD_VERSION,
  CANVAS_FILE_LEGACY_SOURCE_VERSION,
  CANVAS_FILE_LEGACY_SURPLUS_VERSION,
  CANVAS_FILE_VERSION, CANVAS_FILE_BUILDING_MODE_VERSION,
  CANVAS_FILE_PREVIOUS_VERSION,
  CANVAS_PERSIST_KEY,
  CANVAS_PERSIST_LEGACY_FOLD_VERSION,
  CANVAS_PERSIST_VERSION,
  canvasFileVersionForPersist,
  decodeCanvasDocument as decodeCanvasDocumentStructure,
  repairRecoverableCanvasCacheGraph,
  repairSystemSourceCacheGraph,
  type CanvasTransportMigration,
} from './persistence/canvasDocument';
import { reportPersistenceStorageFailure } from './persistence/storageHealth';
import type { AutoPlacementMeta } from './graph/autoPlacement';
import { materialNodeDisplayName } from './data/itemMaterialDisplay';

export type AppNode = Node<AppNodeData> & {
  /** 新节点首次渲染后的标签感知放置请求；纯运行态，不进入历史、文件或本地存储。 */
  autoPlacement?: AutoPlacementMeta;
};

function decodeCanvasDocument(text: string): ReturnType<typeof decodeCanvasDocumentStructure> {
  const document = decodeCanvasDocumentStructure(text);
  const legacy = JSON.parse(text) as { version: number; nodes: AppNode[]; edges: Edge[] };
  if (legacy.version !== CANVAS_FILE_LEGACY_FOLD_VERSION) return document;
  // Structural validation stays independent of the game catalog. Provenance
  // migration runs here only after the complete legacy document is accepted.
  const repaired = repairSystemEdgeCopies(legacy.nodes, legacy.edges);
  const view = projectSystemGraph(migrateLegacySystemGraph(repaired.nodes as AppNode[], repaired.edges as Edge[]));
  const acceptedMaterials = new Map<string, MaterialNodeData>();
  mapNodesDeep(document.nodes as AppNode[], (node) => {
    if (node.data.kind === 'material') acceptedMaterials.set(node.id, node.data);
    return node;
  });
  const nodes = mapNodesDeep(view.nodes as AppNode[], (node) => {
    const accepted = acceptedMaterials.get(node.id);
    if (node.data.kind !== 'material' || !accepted
      || (!node.data.transport && node.data.externalPort?.mode !== 'pool' && !accepted.transport)) return node;
    const { transport: _oldTransport, externalPort: _oldExternalPort, ...data } = node.data;
    return { ...node, data: {
      ...data,
      ...(accepted.transport ? { transport: accepted.transport } : {}),
      ...(accepted.externalPort ? { externalPort: accepted.externalPort } : {}),
    } };
  });
  return { ...document, nodes: normalizeTransportSettings(nodes), edges: view.edges };
}

type ModuleLabels = Record<string, string>;
type PersistedCanvasState = {
  /** Ephemeral migration notice, deliberately omitted by partialize. */
  transportMigration?: CanvasTransportMigration;
  calculationMigration?: { retiredUseNodeIds: string[]; retiredCapNodeIds?: string[] };
  nodes: unknown[];
  edges: unknown[];
  moduleLabels?: ModuleLabels;
  userSystemTemplates?: unknown[];
  /** 画布级计算偏好；旧缓存缺省为 true，保持既有行为。 */
  autoSolve?: boolean;
  /** 是否在画布上显示自动计算快捷开关。 */
  showAutoSolveControl?: boolean;
  /** 是否显示画布顶部的灰色教学提示。 */
  showUsageHints?: boolean;
};
type GraphBundle = { nodes: AppNode[]; edges: Edge[] };
export type MaterialCapabilityApplyResult =
  | Readonly<{ ok: true; kind: 'applied' | 'connected' }>
  | Readonly<{ ok: false; kind: 'missing' | 'conflict' | 'incompatible'; reason: string }>;
type CanvasSnapshot = { graph: SystemSourceGraph; moduleLabels: ModuleLabels };
type DriverEdgeDefinition = {
  ratio: number;
  ignoredInput?: boolean;
  ignoredOutput?: boolean;
  short?: string;
  nameOnly?: boolean;
  icon?: string;
  forced?: boolean;
  note?: string;
  group?: string;
  sub?: string;
  transformId?: string;
  hideRatio?: boolean;
  naturalDrop?: { plantId: string };
};

const HISTORY_LIMIT = 100;
let historyBatchDepth = 0;
let historyBatchBefore: CanvasSnapshot | null = null;
let historyApplying = false;
let historySuppressionDepth = 0;
let historyAutoOpen = false;
let solveRequestSequence = 0;
let autoSolveTimer: number | null = null;

function cloneJSON<T>(value: T): T {
  return JSON.parse(JSON.stringify(value)) as T;
}

function mergeSolvedEdgeUiState(solvedEdges: Edge[], currentEdges: Edge[]): Edge[] {
  const currentById = new Map(currentEdges.map((edge) => [edge.id, edge]));
  return solvedEdges.map((edge) => {
    const current = currentById.get(edge.id);
    return current ? { ...edge, selected: current.selected } : edge;
  });
}

/** Worker 使用计算开始时的快照；写回时保留计算期间发生的纯布局和选择变化。 */
function mergeSolvedNodeUiState(solvedNodes: AppNode[], currentNodes: AppNode[]): AppNode[] {
  const currentById = new Map(currentNodes.map((node) => [node.id, node]));
  return solvedNodes.map((node) => {
    const current = currentById.get(node.id);
    if (!current) return node;
    let data = node.data;
    if (node.data.kind === 'group' && current.data.kind === 'group') {
      const solvedSubgraph = (node.data as FoldNodeData).subgraph;
      const currentSubgraph = (current.data as FoldNodeData).subgraph;
      data = {
        ...(node.data as FoldNodeData),
        subgraph: {
          ...solvedSubgraph,
          nodes: mergeSolvedNodeUiState(solvedSubgraph.nodes as AppNode[], currentSubgraph.nodes as AppNode[]),
          edges: mergeSolvedEdgeUiState(solvedSubgraph.edges, currentSubgraph.edges),
        },
      } as FoldNodeData;
      const origin = current.data.systemOrigin;
      if (origin?.source === 'builtin'
        && foldSystemContentRevision(current.data) === origin.baselineRevision) {
        // 首次后台计算可能补全默认温度等派生配置；这不是用户修改。
        // 只迁移原本未修改实例的基线，已改过的系统必须继续保留修改标记。
        data = withBuiltinSystemOrigin(data as FoldNodeData, origin.templateId);
      }
      // System names and summary visibility may change while this worker is
      // running. They do not affect its equations; retain the current display
      // settings after any built-in baseline refresh (which defaults nameMode).
      const solvedGroup = data as FoldNodeData;
      data = {
        ...solvedGroup,
        name: current.data.name,
        foldNameMode: current.data.foldNameMode,
        canvasHiddenNodeIds: current.data.canvasHiddenNodeIds,
        ...(solvedGroup.systemOrigin ? { systemOrigin: {
          ...solvedGroup.systemOrigin,
          nameMode: current.data.systemOrigin?.nameMode,
        } } : {}),
      };
    }
    const merged: AppNode = {
      ...node,
      data,
      position: current.position,
      selected: current.selected,
      dragging: current.dragging,
      measured: current.measured,
      width: current.width,
      height: current.height,
      zIndex: current.zIndex,
    };
    // autoPlacement 是一次性运行时标记；以当前 UI 为准，且不要把 undefined 重新实体化成字段。
    if (current.autoPlacement) merged.autoPlacement = current.autoPlacement;
    else delete merged.autoPlacement;
    return merged;
  });
}

function canvasSnapshotOf(state: Pick<AppState, 'nodes' | 'edges' | 'moduleLabels'>): CanvasSnapshot {
  return cloneJSON({
    graph: systemSourceFromView(state.nodes, state.edges),
    moduleLabels: state.moduleLabels,
  });
}

function snapshotKey(snapshot: CanvasSnapshot): string {
  return JSON.stringify(snapshot);
}

function sameSnapshot(a: CanvasSnapshot | undefined | null, b: CanvasSnapshot | undefined | null): boolean {
  if (!a || !b) return false;
  return snapshotKey(a) === snapshotKey(b);
}

function isFoldSubgraph(value: unknown): value is FoldSubgraph {
  const v = value as Partial<FoldSubgraph> | undefined;
  return !!v && Array.isArray(v.nodes) && Array.isArray(v.edges) && Array.isArray(v.boundaryNodeIds);
}

function foldSubgraphOf(node: AppNode): FoldSubgraph | null {
  if (node.data.kind !== 'group') return null;
  const subgraph = (node.data as Partial<FoldNodeData>).subgraph;
  return isFoldSubgraph(subgraph) ? subgraph : null;
}

const uniqueStrings = (values: string[]): string[] => [...new Set(values)];

type NaturalDropDriver = {
  ratio?: number;
  naturalDrop?: { plantId?: string };
  [key: string]: unknown;
};

const LEGACY_STANDALONE_SMOKER_PROCESS_ID = `b:${SMOKER_ID}#0`;

/**
 * 旧目录把熏炉运行时 CO₂ 错建成独立配方。若它与真实熏制配方位于同一节点，
 * 先把节点身份迁到真实配方；只有孤立伪配方的节点没有可运行语义，仍交给清洗器丢弃。
 */
function migrateLegacySmokerNodeIdentity(node: AppNode): AppNode {
  if (node.data.kind !== 'process') return node;
  const data = node.data as ProcessNodeData;
  const savedRecipeIds = data.recipeIds ?? [];
  const hasLegacyId = data.processId === LEGACY_STANDALONE_SMOKER_PROCESS_ID
    || savedRecipeIds.includes(LEGACY_STANDALONE_SMOKER_PROCESS_ID);
  if (!hasLegacyId) return node;
  const smokerRecipeIds = uniqueStrings(savedRecipeIds).filter((id) => (
    id !== LEGACY_STANDALONE_SMOKER_PROCESS_ID
    && processById.get(id)?.entityId === SMOKER_ID
  ));
  if (data.processId === LEGACY_STANDALONE_SMOKER_PROCESS_ID && smokerRecipeIds.length === 0) return node;
  const processId = data.processId === LEGACY_STANDALONE_SMOKER_PROCESS_ID
    ? smokerRecipeIds[0]
    : data.processId;
  const recipeOrder = compactRecipeOrder([
    ...(data.recipeOrder ?? []),
    ...smokerRecipeIds,
  ].filter((id) => smokerRecipeIds.includes(id)));
  return {
    ...node,
    data: {
      ...data,
      processId,
      recipeIds: smokerRecipeIds,
      recipeOrder,
    },
  };
}

/**
 * 自然掉落边的比例不是存档真值，而是其关联植物配置的派生值。
 *
 * 旧画布会把当时算出的 ratio 持久化；植物公式、单位或授粉覆盖率修正后，若直接沿用该值，
 * 刷新/导入仍会继续使用旧结果。这里统一做两件事：
 *  1. 删除不进入通用 Growing.shouldGrowOld 状态机的三种植物留下的旧边；
 *  2. 优先按直接产出该“生长度”物质的植物节点配置重算，其次在同一连通分量内找同物种。
 * 没有关联植物的孤立合法边仍按默认人工种植口径刷新，避免 Urchin 等旧单位比例永久滞留。
 */
function syncNaturalDropEdges(nodes: AppNode[], edges: Edge[]): Edge[] {
  const plantNodesByEntity = new Map<string, AppNode[]>();
  for (const node of nodes) {
    if (node.data.kind !== 'process') continue;
    const proc = processById.get((node.data as ProcessNodeData).processId);
    if (proc?.kind !== 'plant') continue;
    const list = plantNodesByEntity.get(proc.entityId) ?? [];
    list.push(node);
    plantNodesByEntity.set(proc.entityId, list);
  }

  const adjacency = new Map<string, string[]>();
  const link = (a: string, b: string) => {
    const list = adjacency.get(a);
    if (list) list.push(b);
    else adjacency.set(a, [b]);
  };
  for (const edge of edges) {
    link(edge.source, edge.target);
    link(edge.target, edge.source);
  }
  const componentCache = new Map<string, Set<string>>();
  const component = (anchor: string): Set<string> => {
    const cached = componentCache.get(anchor);
    if (cached) return cached;
    const seen = new Set<string>([anchor]);
    const stack = [anchor];
    while (stack.length) {
      const current = stack.pop()!;
      for (const next of adjacency.get(current) ?? []) {
        if (seen.has(next)) continue;
        seen.add(next);
        stack.push(next);
      }
    }
    for (const id of seen) componentCache.set(id, seen);
    return seen;
  };

  const nextEdges: Edge[] = [];
  for (const edge of edges) {
    const data = edge.data as { driver?: NaturalDropDriver } | undefined;
    const driver = data?.driver;
    const plantId = driver?.naturalDrop?.plantId;
    if (typeof plantId !== 'string') {
      nextEdges.push(edge);
      continue;
    }
    if (!plantSupportsNaturalCropDrop(plantId)) continue;

    const candidates = plantNodesByEntity.get(plantId) ?? [];
    const directlyAssociated = candidates.find((plantNode) => edges.some((candidate) => (
      candidate.source === plantNode.id && candidate.target === edge.source
    )));
    const reachable = component(edge.source);
    const associated = directlyAssociated ?? candidates.find((plantNode) => reachable.has(plantNode.id));
    const config = associated?.data.kind === 'process'
      ? (associated.data as ProcessNodeData).plant
      : undefined;
    const ratio = naturalDropRatio(plantId, config ?? ({ wild: false } as PlantConfig));
    if (driver?.ratio === ratio) {
      nextEdges.push(edge);
      continue;
    }
    nextEdges.push({
      ...edge,
      data: {
        ...(edge.data as object),
        driver: { ...driver, ratio },
      },
    });
  }
  return nextEdges;
}

function countLegacyInterfaceNodes(rawNodes: unknown): number {
  if (!Array.isArray(rawNodes)) return 0;
  let count = 0;
  for (const raw of rawNodes) {
    if (!raw || typeof raw !== 'object') continue;
    const data = (raw as { data?: unknown }).data;
    if (!data || typeof data !== 'object') continue;
    const kind = (data as { kind?: unknown }).kind;
    if (kind === 'interface') count += 1;
    if (kind === 'group') {
      count += countLegacyInterfaceNodes((data as { subgraph?: { nodes?: unknown } }).subgraph?.nodes);
    } else if (kind === 'system') {
      count += countLegacyInterfaceNodes((data as { implementation?: { nodes?: unknown } }).implementation?.nodes);
    }
  }
  return count;
}

function countLegacyInterfaceNodesInTemplates(rawTemplates: unknown): number {
  if (!Array.isArray(rawTemplates)) return 0;
  return rawTemplates.reduce((sum, template) => {
    if (!template || typeof template !== 'object') return sum;
    return sum + countLegacyInterfaceNodes((template as { graph?: { nodes?: unknown } }).graph?.nodes);
  }, 0);
}

function legacyInterfaceMigrationNotice(count: number): string | undefined {
  return count > 0 ? `已移除 ${count} 个旧版未挂接接口占位，其他画布内容已保留` : undefined;
}

/**
 * 测试驱动的配置与真实边必须一一对应。损坏数据不能只投影剩余端口继续计算，
 * 否则用于交流的可视图会和进入求解器的方程不一致；这种节点整体丢弃，物质节点仍保留。
 */
function sanitizeTestDriverTopology(nodes: AppNode[], edges: Edge[]): GraphBundle {
  const nodeById = new Map(nodes.map((node) => [node.id, node]));
  const invalidDriverIds = new Set<string>();
  const normalizedEdgeById = new Map<string, Edge>();

  for (const node of nodes) {
    if (node.data.kind !== 'process' || !(node.data as ProcessNodeData).testDriver) continue;
    const config = (node.data as ProcessNodeData).testDriver!;
    const portById = new Map(config.ports.map((port) => [port.id, port]));
    const seen = new Set<string>();
    const incident = edges.filter((edge) => edge.source === node.id || edge.target === node.id);
    for (const edge of incident) {
      const testPort = (edge.data as Partial<TestPortEdgeData> | undefined)?.testPort;
      if (!testPort || typeof testPort.id !== 'string') {
        invalidDriverIds.add(node.id);
        continue;
      }
      const port = portById.get(testPort.id);
      const direction: TestDriverPortDirection = edge.target === node.id ? 'input' : 'output';
      const materialNodeId = direction === 'input' ? edge.source : edge.target;
      const materialNode = nodeById.get(materialNodeId);
      if (!port || seen.has(port.id) || port.direction !== direction || materialNode?.data.kind !== 'material') {
        invalidDriverIds.add(node.id);
        continue;
      }
      const materialId = (materialNode.data as MaterialNodeData).materialId;
      const rate = flowToGs(materialId, port.amount);
      if (!(rate > 0) || !Number.isFinite(rate)) {
        invalidDriverIds.add(node.id);
        continue;
      }
      seen.add(port.id);
      normalizedEdgeById.set(edge.id, {
        ...edge,
        type: 'rate',
        animated: false,
        data: {
          ...(edge.data as object),
          testPort: { id: port.id },
          rate,
          continuous: true,
          label: flowLabel(materialId, rate, ' · 每份驱动'),
          pending: undefined,
        },
      });
    }
    if (seen.size !== config.ports.length || incident.length !== config.ports.length) {
      invalidDriverIds.add(node.id);
    }
  }

  const keptNodes = nodes.filter((node) => !invalidDriverIds.has(node.id));
  const keptNodeIds = new Set(keptNodes.map((node) => node.id));
  const keptEdges = edges.flatMap((edge) => {
    if (!keptNodeIds.has(edge.source) || !keptNodeIds.has(edge.target)) return [];
    const hasTestPort = !!(edge.data as Partial<TestPortEdgeData> | undefined)?.testPort;
    const sourceTestDriver = nodeById.get(edge.source)?.data.kind === 'process'
      && !!(nodeById.get(edge.source)!.data as ProcessNodeData).testDriver;
    const targetTestDriver = nodeById.get(edge.target)?.data.kind === 'process'
      && !!(nodeById.get(edge.target)!.data as ProcessNodeData).testDriver;
    if (hasTestPort && !sourceTestDriver && !targetTestDriver) return [];
    return [normalizedEdgeById.get(edge.id) ?? edge];
  });
  return { nodes: keptNodes, edges: keptEdges };
}

/** Remove the old automatically generated oxidizer input when no tank was installed. */
function migrateUnconfiguredRocketOxidizerPorts(nodes: AppNode[], edges: Edge[]): GraphBundle {
  const nodeById = new Map(nodes.map((node) => [node.id, node]));
  const detachedMaterialIds = new Set<string>();
  const nextEdges = edges.filter((edge) => {
    const target = nodeById.get(edge.target);
    if (target?.data.kind !== 'process' || !isRocketProcessId(target.data.processId)
      || !target.data.rocket || rocketOxidizerStorage(target.data.rocket) !== 'none') return true;
    const ref = edgeCalculationEvidenceRef(edge);
    const edgeData = edge.data as { boundary?: boolean; pending?: boolean } | undefined;
    const source = nodeById.get(edge.source);
    if (edgeData?.boundary || edgeData?.pending || ref?.nodeId !== target.id
      || ref.portKey !== 'rocket/input/oxidizer' || source?.data.kind !== 'material'
      || source.data.materialId !== target.data.rocket.oxidizerId) return true;
    detachedMaterialIds.add(source.id);
    return false;
  });
  if (detachedMaterialIds.size === 0) return { nodes, edges };
  const connectedIds = new Set(nextEdges.flatMap((edge) => [edge.source, edge.target]));
  return {
    nodes: nodes.filter((node) => !detachedMaterialIds.has(node.id) || connectedIds.has(node.id)
      || (node.data.kind === 'material' && keepMaterialNodeAfterPortChange(node.data))),
    edges: nextEdges,
  };
}

function sanitizeGraphBundle(rawNodes: unknown, rawEdges: unknown): GraphBundle {
  const nodes = Array.isArray(rawNodes) ? rawNodes as AppNode[] : [];
  const edges = Array.isArray(rawEdges) ? rawEdges as Edge[] : [];
  const migrated = migrateSpaceRacerUseEvents(nodes, edges);
  return sanitizeGraphScope(migrated.nodes, migrated.edges);
}

function sanitizeGraphScope(
  rawNodes: unknown,
  rawEdges: unknown,
): GraphBundle {
  const migrated = migrateLegacyThermalPlugins(Array.isArray(rawNodes) ? rawNodes as AppNode[] : [], Array.isArray(rawEdges) ? rawEdges as Edge[] : []);
  const sourceNodes = migrated.nodes;
  const sourceEdges = migrated.edges;

  const nextNodes: AppNode[] = [];
  for (const sourceNode of sourceNodes) {
    const node = migrateLegacySmokerNodeIdentity(sourceNode);
    if (!node || typeof node.id !== 'string' || !node.data || typeof node.data.kind !== 'string') continue;
    if (node.data.kind === 'material') {
      const data = node.data as Partial<MaterialNodeData>;
      const testMaterial = normalizeTestMaterialConfig(data.testMaterial);
      const isTestMaterial = isTestMaterialId(data.materialId) && !!testMaterial;
      if (typeof data.materialId !== 'string' || (!defaultLibrary.materials[data.materialId] && !isTestMaterial && !isRocketTravelMaterialId(data.materialId))) continue;
      const rawBinding = data.itemMaterial;
      const validBinding = !isTestMaterial && rawBinding
        && typeof rawBinding.primaryElementId === 'string'
        && ['manual', 'recipe', 'prefab', 'state'].includes(rawBinding.source)
        && itemPrimaryElementIds(data.materialId).includes(rawBinding.primaryElementId)
        ? rawBinding
        : undefined;
      const { itemMaterial: _discardedBinding, testMaterial: _discardedTestMaterial, ...cleanData } = data;
      nextNodes.push({
        ...node,
        type: 'material',
        data: withDefaultMaterialSurplusPolicy({
          ...cleanData,
          ...(validBinding ? { itemMaterial: validBinding } : {}),
          ...(isTestMaterial ? { testMaterial } : {}),
        } as MaterialNodeData),
      });
      continue;
    }
    if (node.data.kind === 'process') {
      const data = node.data as Partial<ProcessNodeData>;
      const testDriver = normalizeTestDriverConfig(data.testDriver);
      const isTestDriver = data.processId === TEST_DRIVER_PROCESS_ID && !!testDriver;
      if (typeof data.processId !== 'string' || (!processById.has(data.processId) && !isTestDriver)) continue;
      const { testDriver: _discardedTestDriver, ...cleanData } = withoutLegacyBuildingMode(data);
      nextNodes.push({
        ...node,
        type: 'process',
        data: {
          ...cleanData,
          ...(isTestDriver ? { testDriver, recipeIds: [] } : {}),
        } as ProcessNodeData,
      });
      continue;
    }
    // 旧版接口节点只表示尚未兑现的配置意图；真实配置成功后本来就会消解。
    // 恢复时保留物质与其它拓扑，直接丢弃这种无计算意义的占位节点。
    if ((node.data as { kind: string }).kind === 'interface') continue;
    if (node.data.kind === 'group') {
      const subgraph = foldSubgraphOf(node);
      if (!subgraph) continue;
      const legacyInterfaceIds = new Set((subgraph.nodes as Array<{ id?: string; data?: { kind?: string } }>)
        .filter((child) => child.data?.kind === 'interface' && typeof child.id === 'string')
        .map((child) => child.id!));
      const interfaceOnlyBoundaryIds = new Set(subgraph.boundaryNodeIds.filter((boundaryId) => {
        const incident = subgraph.edges.filter((edge) => edge.source === boundaryId || edge.target === boundaryId);
        return incident.length > 0 && incident.every((edge) => (
          legacyInterfaceIds.has(edge.source)
          || legacyInterfaceIds.has(edge.target)
          || !!(edge.data as { iface?: boolean } | undefined)?.iface
        ));
      }));
      const child = sanitizeGraphScope(subgraph.nodes, subgraph.edges);
      const childNodes = child.nodes.filter((childNode) => !interfaceOnlyBoundaryIds.has(childNode.id));
      const childIds = new Set(childNodes.map((n) => n.id));
      const childEdges = child.edges.filter((edge) => childIds.has(edge.source) && childIds.has(edge.target));
      nextNodes.push({
        ...node,
        type: 'foldnode',
        data: {
          ...(node.data as FoldNodeData),
          subgraph: {
            nodes: childNodes,
            edges: childEdges,
            boundaryNodeIds: subgraph.boundaryNodeIds.filter((id) => (
              childIds.has(id) && !interfaceOnlyBoundaryIds.has(id)
            )),
            ports: subgraph.ports?.filter((port) => childIds.has(port.materialNodeId) && !interfaceOnlyBoundaryIds.has(port.materialNodeId)),
          },
        } as FoldNodeData,
      });
      continue;
    }
  }

  const ids = new Set(nextNodes.map((n) => n.id));
  const nextEdges = sourceEdges.filter((edge) => {
    if (!edge
      || typeof edge.id !== 'string'
      || typeof edge.source !== 'string'
      || typeof edge.target !== 'string'
      || !ids.has(edge.source)
      || !ids.has(edge.target)
      || !!(edge.data as { iface?: boolean } | undefined)?.iface) return false;
    if (!(edge.data as { fold?: boolean } | undefined)?.fold) return true;
    const sourceGroup = nextNodes.find((node) => node.id === edge.source && node.data.kind === 'group');
    if (sourceGroup?.data.kind === 'group') {
      return (sourceGroup.data as FoldNodeData).subgraph.boundaryNodeIds.includes(edge.target);
    }
    const targetGroup = nextNodes.find((node) => node.id === edge.target && node.data.kind === 'group');
    return targetGroup?.data.kind !== 'group'
      || (targetGroup.data as FoldNodeData).subgraph.boundaryNodeIds.includes(edge.source);
  });
  const testSanitized = sanitizeTestDriverTopology(nextNodes, nextEdges);
  const rocketMigrated = migrateUnconfiguredRocketOxidizerPorts(testSanitized.nodes, testSanitized.edges);
  const smokerMigrated = migrateSmokerRecipePorts(rocketMigrated.nodes, rocketMigrated.edges);
  const naturalDropSynced = syncNaturalDropEdges(smokerMigrated.nodes, smokerMigrated.edges);
  // 早期 v6 画布已经把自补充蛋从净蛋中扣除，却没有保存其孵化后的蛋壳端口。
  // 恢复/导入/个人系统统一在这里幂等补齐，折叠子图会由上面的递归自然覆盖。
  const archivedEdges = markRetiredBiologicalHeatEdges(smokerMigrated.nodes, naturalDropSynced);
  const critterShellMigrated = migrateCritterReplacementEggShellOutputs(smokerMigrated.nodes, archivedEdges);
  // v6 早期画布把厕所保存成“厕所过程 → 复制人”的联系边，之后一度把厕所
  // 物理账本内建进人物。现在先按当前配置刷新为“厕所使用”事件端口，再由后续
  // 统一关系迁移把旧联系边翻转为 人物→使用事件→厕所。
  const wasteMigrated = migrateEmbeddedDuplicantWaste(critterShellMigrated.nodes, critterShellMigrated.edges);
  const serviceScaleMigrated = migrateServiceVisitFacilities(wasteMigrated.nodes, wasteMigrated.edges);
  const relations = migrateLegacyRelationEdges(serviceScaleMigrated.nodes, serviceScaleMigrated.edges);
  return syncSweetleEggChanceContext(relations.nodes, relations.edges);
}

function configuredProcessItemPorts(data: ProcessNodeData): { inputs: ProcPort[]; outputs: ProcPort[] } {
  if (isRobotEnergyProcess(data.processId)) return robotEnergyStats(data.processId, data.robotEnergy);
  if (data.processId === 'd:bionic') return bionicPorts(data.bionic ?? DEFAULT_BIONIC_CONFIG);
  const ids = uniqueStrings([...(data.recipeIds ?? []), data.processId]);
  const ports = ids
    .map((id) => processById.get(id))
    .filter((process): process is Process => !!process)
    .map((process) => effectiveManualRecipePorts(process, data.manualWork));
  return {
    inputs: ports.flatMap((port) => port.inputs),
    outputs: ports.flatMap((port) => port.outputs),
  };
}

/**
 * 剪刀会把一个物质库存拆成两个节点。材料值继续保留，但“由上游锁定”只能留在
 * 仍直接连接对应产出过程的一侧；失去产出端的一侧降为可编辑的 manual 锁定。
 */
function refreshSplitItemMaterialOrigins(
  nodes: AppNode[],
  edges: Edge[],
  materialNodeIds: ReadonlySet<string>,
): AppNode[] {
  const nodeById = new Map(nodes.map((node) => [node.id, node]));
  return nodes.map((node) => {
    if (!materialNodeIds.has(node.id) || node.data.kind !== 'material') return node;
    const data = node.data as MaterialNodeData;
    if (!data.itemMaterial || !isMultiPrimaryElementItem(data.materialId)) return node;
    const producerBindings = edges.flatMap((edge): ItemMaterialBinding[] => {
      if (edge.target !== node.id) return [];
      const producer = nodeById.get(edge.source);
      if (producer?.data.kind !== 'process') return [];
      return configuredProcessItemPorts(producer.data as ProcessNodeData).outputs
        .filter((port) => port.materialId === data.materialId && port.itemMaterial)
        .map((port) => port.itemMaterial!);
    });
    const primaryIds = new Set(producerBindings.map((binding) => binding.primaryElementId));
    const producerBinding = primaryIds.size === 1
      ? producerBindings[0]
      : producerBindings.find((binding) => binding.primaryElementId === data.itemMaterial!.primaryElementId);
    const itemMaterial: ItemMaterialBinding = producerBinding ?? {
      primaryElementId: data.itemMaterial.primaryElementId,
      source: 'manual',
    }
    if (
      itemMaterial.primaryElementId === data.itemMaterial.primaryElementId
      && itemMaterial.source === data.itemMaterial.source
    ) return node;
    return { ...node, data: { ...data, itemMaterial } };
  });
}

/** 单个损坏的个人系统只丢弃自身，不能拖累主画布恢复。 */
function sanitizeUserSystemTemplates(rawTemplates: unknown): UserSystemTemplate[] {
  if (!Array.isArray(rawTemplates)) return [];
  const accepted: UserSystemTemplate[] = [];
  const acceptedIds = new Set<string>();
  for (const raw of rawTemplates) {
    if (!isUserSystemTemplateCandidate(raw) || acceptedIds.has(raw.id) || !Number.isFinite(raw.createdAt)) continue;
    try {
      const document = decodeCanvasDocument(JSON.stringify({
        format: CANVAS_FILE_FORMAT,
        version: (raw as { schemaVersion: number }).schemaVersion === 2
          ? CANVAS_FILE_LEGACY_SOURCE_VERSION
          : (raw as { schemaVersion: number }).schemaVersion === 7 ? CANVAS_FILE_VERSION
            : (raw as { schemaVersion: number }).schemaVersion === 6 ? 17
            : (raw as { schemaVersion: number }).schemaVersion === 5 ? CANVAS_FILE_BUILDING_MODE_VERSION
            : (raw as { schemaVersion: number }).schemaVersion === 4 ? CANVAS_FILE_LEGACY_SURPLUS_VERSION
            : (raw as { schemaVersion: number }).schemaVersion === 3 ? CANVAS_FILE_PREVIOUS_VERSION : CANVAS_FILE_LEGACY_FOLD_VERSION,
        nodes: raw.graph.nodes,
        edges: raw.graph.edges,
        moduleLabels: {},
      }));
      const sanitized = sanitizeGraphBundle(document.nodes, document.edges);
      const evidenceBound = bindMissingCalculationEvidenceRefs(sanitized.nodes, sanitized.edges);
      const graph: GraphBundle = {
        nodes: canonicalizeTemperatureVariablesByName([...evidenceBound.nodes] as AppNode[]),
        edges: [...evidenceBound.edges],
      };
      const group = graph.nodes.find((node) => node.id === raw.groupId && node.data.kind === 'group');
      if (!group || group.data.kind !== 'group') continue;
      const boundaryIds = new Set((group.data as FoldNodeData).subgraph.boundaryNodeIds);
      const hasEveryBoundary = [...boundaryIds].every((id) => (
        graph.nodes.some((node) => node.id === id && node.data.kind === 'material')
      ));
      if (!hasEveryBoundary) continue;
      const normalized = snapshotUserSystem(graph, raw.groupId, {
        id: raw.id,
        name: raw.name.trim() || '自定义系统',
        createdAt: raw.createdAt,
      });
      if (!normalized) continue;
      acceptedIds.add(raw.id);
      accepted.push({
        ...normalized,
        iconUrl: raw.iconUrl.trim() || normalized.iconUrl || FALLBACK_SYSTEM_ICON,
      });
    } catch (error) {
      // An unsupported experimental template is valid saved work, not corrupt
      // data. Let the bootstrap gate preserve the entire cache before writing.
      if (error instanceof CanvasDocumentError && error.code === 'unsupported-quantity-reference') throw error;
      console.warn(`[persist] 已忽略损坏的个人系统 ${raw.id}:`, error);
    }
  }
  return accepted;
}

/** 右下角工具:hand=拖手(默认) / box=框选 / cut=剪刀 / priority=优先级。 */
export type ToolKind = 'hand' | 'cut' | 'connect' | 'box' | 'priority';

let idCounter = 1;
const nextId = (prefix: string) => `${prefix}_${idCounter++}`;
const nextTemperatureVariableId = () => (
  typeof globalThis.crypto?.randomUUID === 'function'
    ? `tempvar_${globalThis.crypto.randomUUID()}`
    : nextId('tempvar')
);
let temperatureEditCounter = 1;
const nextTemperatureEditVersion = () => temperatureEditCounter++;
// 持久化恢复后:把全局 id 计数器顶到存档里最大 id 之上,防止新建节点/边的 id 与存档相撞
// (所有 prefix——mat_/e_/proc_/iface_——共用这一个计数器,故扫所有 id 的数字后缀取 max)。
export function bumpIdCounterFrom(nodes: AppNode[], edges: Edge[]) {
  let max = 0;
  let maxTemperatureEdit = 0;
  const scan = (id: string) => { const m = /_(\d+)$/.exec(id); if (m) max = Math.max(max, Number(m[1])); };
  const scanEdit = (value: unknown) => {
    if (typeof value === 'number' && Number.isFinite(value)) maxTemperatureEdit = Math.max(maxTemperatureEdit, value);
  };
  const scanNode = (node: AppNode) => {
    scan(node.id);
    const data = (node as Partial<AppNode>).data as AppNodeData | undefined;
    if (data?.kind === 'material') {
      const temperature = (data as MaterialNodeData).temperature;
      scanEdit(temperature?.editedAt);
      if (validTemperatureVariableRef(temperature)) scan(temperature.variableId);
    } else if (data?.kind === 'process') {
      const pd = data as ProcessNodeData;
      // A removed port can retain its former target for restoration. Reserve
      // that identity after reload so a newly created node cannot inherit it.
      for (const port of pd.ignoredPorts ?? []) if (port.materialNodeId) scan(port.materialNodeId);
      scanEdit(pd.steamTurbine?.steamTempEditedAt);
      scanEdit(pd.temperatureChange?.fromTempEditedAt);
      scanEdit(pd.temperatureChange?.toTempEditedAt);
      scanEdit(pd.transition?.fromTempEditedAt);
      scanEdit(pd.transition?.phaseTempEditedAt);
    }
    const subgraph = data?.kind === 'group' ? foldSubgraphOf(node) : null;
    if (subgraph) {
      for (const child of subgraph.nodes as AppNode[]) scanNode(child);
      for (const edge of subgraph.edges) scan(edge.id);
    }
  };
  for (const n of nodes) scanNode(n);
  for (const e of edges) scan(e.id);
  idCounter = Math.max(idCounter, max + 1);
  temperatureEditCounter = Math.max(temperatureEditCounter, maxTemperatureEdit + 1);
}

// 求解与图清洗共用的极小阈值，放在 store 初始化之前供下方所有路径使用。
const EPS = 1e-6;

type ScalarEquation = Readonly<{
  constant: number;
  coeffs: ReadonlyMap<string, number>;
}>;

type ScalarEquationConflict = Readonly<{
  equationIds: readonly string[];
  variableKeys: readonly string[];
}>;

/**
 * Solve independent equation/unknown components separately so one broken heat
 * exchanger does not suppress valid temperatures elsewhere on the canvas.
 * Equations use `constant + Σ(coefficient × unknown) = 0`.
 */
function solveScalarEquationComponents(
  equations: ReadonlyMap<string, ScalarEquation>,
  activeEquationIds: ReadonlySet<string>,
): { solved: Map<string, number>; conflicts: ScalarEquationConflict[] } {
  const active = new Map([...equations].filter(([equationId]) => activeEquationIds.has(equationId)));
  const equationIdsByVariable = new Map<string, Set<string>>();
  for (const [equationId, equation] of active) {
    for (const variableKey of equation.coeffs.keys()) {
      const ids = equationIdsByVariable.get(variableKey) ?? new Set<string>();
      ids.add(equationId);
      equationIdsByVariable.set(variableKey, ids);
    }
  }

  const solved = new Map<string, number>();
  const conflicts: ScalarEquationConflict[] = [];
  const visitedEquationIds = new Set<string>();
  for (const startEquationId of active.keys()) {
    if (visitedEquationIds.has(startEquationId)) continue;
    const componentEquationIds = new Set<string>();
    const componentVariableKeys = new Set<string>();
    const queue = [startEquationId];
    visitedEquationIds.add(startEquationId);
    for (let index = 0; index < queue.length; index++) {
      const equationId = queue[index];
      componentEquationIds.add(equationId);
      const equation = active.get(equationId);
      if (!equation) continue;
      for (const variableKey of equation.coeffs.keys()) {
        componentVariableKeys.add(variableKey);
        for (const linkedEquationId of equationIdsByVariable.get(variableKey) ?? []) {
          if (visitedEquationIds.has(linkedEquationId)) continue;
          visitedEquationIds.add(linkedEquationId);
          queue.push(linkedEquationId);
        }
      }
    }

    const equationIds = [...componentEquationIds];
    const variableKeys = [...componentVariableKeys];
    const A = equationIds.map((equationId) => {
      const equation = active.get(equationId)!;
      return variableKeys.map((variableKey) => equation.coeffs.get(variableKey) ?? 0);
    });
    const b = equationIds.map((equationId) => -active.get(equationId)!.constant);
    // nVars=0 is intentional: solveDenseLinear then detects native 0 = nonzero
    // contradictions instead of silently discarding constant-only heat rows.
    const solution = solveDenseLinear(A, b, variableKeys.length);
    if (!solution.consistent) {
      conflicts.push({ equationIds, variableKeys });
      continue;
    }
    for (let variableIndex = 0; variableIndex < variableKeys.length; variableIndex++) {
      const determined = solution.nullspace.every((direction) => Math.abs(direction[variableIndex]) <= EPS);
      const value = solution.particular[variableIndex];
      if (determined && Number.isFinite(value)) solved.set(variableKeys[variableIndex], value);
    }
  }
  return { solved, conflicts };
}
const DRIVER_TRANSFORM_BY_ID = new Map(DRIVER_TRANSFORMS.map((transform) => [transform.id, transform] as const));

/**
 * Driver edges persist enough presentation data to render without rebuilding
 * their topology. Refresh those static fields from the registry during solve
 * so existing canvases immediately receive copy/layout fixes.
 */
function syncDriverDisplayDefinition(
  driver: DriverEdgeDefinition,
  targetMaterialId?: string,
): DriverEdgeDefinition {
  const transform = driver.transformId ? DRIVER_TRANSFORM_BY_ID.get(driver.transformId) : undefined;
  if (!transform) return driver;
  const {
    short: _oldShort,
    sub: oldSub,
    nameOnly: _oldNameOnly,
    icon: _oldIcon,
    forced: _oldForced,
    note: _oldNote,
    hideRatio: _oldHideRatio,
    ...runtime
  } = driver;
  const registeredOutputs = driverTransformOutputs(transform);
  const registeredOutput = registeredOutputs.find((output) => (
    output.target === targetMaterialId && Math.abs(output.ratio - driver.ratio) <= EPS
  )) ?? registeredOutputs.find((output) => output.target === targetMaterialId);
  // 多产物驱动的每条边有独立事件产量（如爆炸的热量与废料/核尘埃）。
  // 旧画布同步文案时必须按目标物质恢复对应 sub，不能把主产物说明覆盖到副产物。
  const refreshedSub = registeredOutput ? registeredOutput.sub : transform.sub ?? oldSub;
  return {
    ...runtime,
    // 爆炸是目录定义的固定事件；旧画布中的 120kDTU 比例也必须随模型修正。
    ...(transform.id.startsWith('explode:') && registeredOutput
      ? { ratio: registeredOutput.ratio } : {}),
    short: transform.short,
    ...(refreshedSub !== undefined ? { sub: refreshedSub } : {}),
    ...(transform.nameOnly !== undefined ? { nameOnly: transform.nameOnly } : {}),
    ...(transform.icon !== undefined ? { icon: transform.icon } : {}),
    ...(transform.forced !== undefined ? { forced: transform.forced } : {}),
    ...(transform.note !== undefined ? { note: transform.note } : {}),
    ...(transform.hideRatio !== undefined ? { hideRatio: transform.hideRatio } : {}),
  };
}

export function findNodeDeep(nodes: AppNode[], nodeId: string): AppNode | undefined {
  for (const node of nodes) {
    if (node.id === nodeId) return node;
    const subgraph = foldSubgraphOf(node);
    if (subgraph) {
      const found = findNodeDeep(subgraph.nodes as AppNode[], nodeId);
      if (found) return found;
    }
  }
  return undefined;
}

export function selectedNodesDeep(nodes: AppNode[]): AppNode[] {
  const selected: AppNode[] = [];
  for (const node of nodes) {
    if (node.selected) selected.push(node);
    const subgraph = foldSubgraphOf(node);
    if (subgraph) selected.push(...selectedNodesDeep(subgraph.nodes as AppNode[]));
  }
  return selected;
}

function mapNodesDeep(nodes: AppNode[], fn: (node: AppNode) => AppNode): AppNode[] {
  return nodes.map((node) => {
    const subgraph = foldSubgraphOf(node);
    const withChildren = subgraph
      ? {
          ...node,
          data: {
            ...(node.data as FoldNodeData),
            subgraph: {
              ...subgraph,
              nodes: mapNodesDeep(subgraph.nodes as AppNode[], fn),
            },
          } as FoldNodeData,
        }
      : node;
    return fn(withChildren as AppNode);
  });
}

/** Returning to the outer canvas must not retain an invisible inner selection. */
function clearSystemMemberSelection(nodes: AppNode[]): AppNode[] {
  return nodes.map((node) => node.data.kind === 'group' ? {
    ...node,
    data: {
      ...node.data,
      subgraph: {
        ...node.data.subgraph,
        nodes: mapNodesDeep(node.data.subgraph.nodes as AppNode[], (child) => (
          child.selected ? { ...child, selected: false } : child
        )),
      },
    },
  } : node);
}

export function allNodesDeep(nodes: AppNode[]): AppNode[] {
  return nodes.flatMap((node) => {
    const subgraph = foldSubgraphOf(node);
    return subgraph ? [node, ...allNodesDeep(subgraph.nodes as AppNode[])] : [node];
  });
}

/**
 * 温度变量对用户是“同名即相等”的名称关系；稳定 ID 只服务存档兼容与内部引用。
 * 载入旧图时把同名异 ID 合并为首次出现的 ID，并把误用同一 ID 的异名
 * 关系拆开，确保内部方程身份与界面语义始终一致。
 */
function canonicalizeTemperatureVariablesByName(nodes: AppNode[]): AppNode[] {
  const reservedIds = new Set<string>();
  const canonicalTemperatureByNodeId = new Map<string, MaterialTemperatureConfig | undefined>();
  // 同一折叠边界会同时存在于外层图和子图快照。每层先扫描直接节点、再递归，
  // 让较浅的外层节点成为配置真源，不受 [group, ...boundaryNodes] 数组顺序影响。
  const collectCanonicalTemperatures = (items: readonly AppNode[]) => {
    for (const node of items) {
      if (node.data.kind !== 'material') continue;
      const temperature = (node.data as MaterialNodeData).temperature;
      if (!canonicalTemperatureByNodeId.has(node.id)) {
        canonicalTemperatureByNodeId.set(node.id, temperature);
      }
      if (temperature?.mode === 'variable'
        && typeof temperature.variableId === 'string'
        && temperature.variableId.trim()) {
        reservedIds.add(temperature.variableId.trim());
      }
    }
    for (const node of items) {
      const subgraph = foldSubgraphOf(node);
      if (subgraph) collectCanonicalTemperatures(subgraph.nodes as AppNode[]);
    }
  };
  collectCanonicalTemperatures(nodes);

  const canonicalByName = new Map<string, { id: string; name: string }>();
  const claimedNameById = new Map<string, string>();
  const freshId = () => {
    let id = nextTemperatureVariableId();
    while (reservedIds.has(id)) id = nextTemperatureVariableId();
    reservedIds.add(id);
    return id;
  };
  for (const temperature of canonicalTemperatureByNodeId.values()) {
    if (temperature?.mode !== 'variable') continue;
    const name = normalizeTemperatureVariableName(temperature.variableName ?? '');
    if (!name || canonicalByName.has(name)) continue;
    const requestedId = typeof temperature.variableId === 'string' ? temperature.variableId.trim() : '';
    const claimedName = requestedId ? claimedNameById.get(requestedId) : undefined;
    const canonical = {
      id: !requestedId || (claimedName && claimedName !== name) ? freshId() : requestedId,
      name,
    };
    canonicalByName.set(name, canonical);
    claimedNameById.set(canonical.id, name);
  }

  return mapNodesDeep(nodes, (node) => {
    if (node.data.kind !== 'material') return node;
    const data = node.data as MaterialNodeData;
    const temperature = canonicalTemperatureByNodeId.get(node.id);
    if (temperature?.mode !== 'variable') {
      if (data.temperature === temperature) return node;
      return { ...node, data: { ...data, temperature } };
    }
    const name = normalizeTemperatureVariableName(temperature.variableName ?? '');
    if (!name) {
      return {
        ...node,
        data: {
          ...data,
          temperature: {
            mode: 'solve',
            heatSide: temperature.heatSide ?? 'output',
            editedAt: temperature.editedAt,
          },
        },
      };
    }
    const canonical = canonicalByName.get(name)!;
    if (data.temperature === temperature
      && temperature.variableId === canonical.id
      && temperature.variableName === canonical.name) return node;
    return {
      ...node,
      data: {
        ...data,
        temperature: {
          ...temperature,
          variableId: canonical.id,
          variableName: canonical.name,
        },
      },
    };
  });
}

function mapEdgesDeep(nodes: AppNode[], edges: Edge[], fn: (edge: Edge) => Edge): { nodes: AppNode[]; edges: Edge[] } {
  return {
    nodes: nodes.map((node) => {
      const subgraph = foldSubgraphOf(node);
      if (!subgraph) return node;
      const data = node.data as FoldNodeData;
      const child = mapEdgesDeep(subgraph.nodes as AppNode[], subgraph.edges, fn);
      return { ...node, data: { ...data, subgraph: { ...subgraph, nodes: child.nodes, edges: child.edges } } as FoldNodeData };
    }),
    edges: edges.map(fn),
  };
}

/** 折叠边界在顶层和子图中共用同一 id；合并物质时必须优先保留这份稳定身份。 */
function foldBoundaryNodeIds(nodes: readonly AppNode[], target = new Set<string>()): Set<string> {
  for (const node of nodes) {
    const subgraph = foldSubgraphOf(node);
    if (!subgraph) continue;
    for (const boundaryId of subgraph.boundaryNodeIds) target.add(boundaryId);
    foldBoundaryNodeIds(subgraph.nodes as AppNode[], target);
  }
  return target;
}

/** Lifecycle only: a port change must not discard an explicitly configured view.
 * Transport membership does not imply external flow, a fixed anchor or a breakpoint. */
function keepMaterialNodeAfterPortChange(data: MaterialNodeData): boolean {
  return (data.settlementSource !== 'default' && (data.externalPort != null || materialSettlement(data) !== 'normal'))
    || data.externalPort?.mode === 'pin' || transportChannelOf(data) != null;
}

function updateGraphContainingNode(
  nodes: AppNode[],
  edges: Edge[],
  nodeId: string,
  updater: (graph: GraphBundle) => GraphBundle,
  promoteNewMaterialBoundaries = false,
): { graph: GraphBundle; updated: boolean } {
  if (nodes.some((n) => n.id === nodeId)) return { graph: updater({ nodes, edges }), updated: true };
  let updated = false;
  const promotedNodes = new Map<string, AppNode>();
  const promotedEdges = new Map<string, Edge>();
  const removedBoundaryNodeIds = new Set<string>();
  const removedFoldEdgeIds = new Set<string>();
  const nextNodes = nodes.map((node) => {
    const subgraph = foldSubgraphOf(node);
    if (!subgraph) return node;
    const data = node.data as FoldNodeData;
    const child = updateGraphContainingNode(
      subgraph.nodes as AppNode[], subgraph.edges, nodeId, updater, promoteNewMaterialBoundaries,
    );
    if (!child.updated) return node;
    updated = true;

    const boundaryNodeIds = new Set(subgraph.boundaryNodeIds);
    // A boundary rendering owns no material settings. If its last local use was
    // removed, discard that rendering even when the shared root material has an
    // authored breakpoint or quantity and must stay for another system.
    const detachedAliases = new Set(subgraph.boundaryNodeIds.filter(id => (
      subgraph.edges.some(edge => edge.source === id || edge.target === id)
      && !child.graph.edges.some(edge => edge.source === id || edge.target === id)
    )));
    const childNodes = child.graph.nodes.filter(childNode => !detachedAliases.has(childNode.id));
    const nextChildNodeIds = new Set(childNodes.map((childNode) => childNode.id));
    // 动态端口被关闭/换料时，子图已删除旧物质；同步清掉折叠卡片的边界记录与视觉边。
    for (const boundaryId of subgraph.boundaryNodeIds) {
      if (nextChildNodeIds.has(boundaryId)) continue;
      boundaryNodeIds.delete(boundaryId);
      removedBoundaryNodeIds.add(boundaryId);
      removedFoldEdgeIds.add(`fold:${node.id}:${boundaryId}:in`);
      removedFoldEdgeIds.add(`fold:${node.id}:${boundaryId}:out`);
    }
    if (promoteNewMaterialBoundaries) {
      const previousChildIds = new Set((subgraph.nodes as AppNode[]).map((childNode) => childNode.id));
      for (const candidate of childNodes) {
        if (previousChildIds.has(candidate.id) || candidate.data.kind !== 'material') continue;
        const incident = child.graph.edges.filter((edge) => edge.source === candidate.id || edge.target === candidate.id);
        const produced = incident.some((edge) => edge.target === candidate.id);
        const consumed = incident.some((edge) => edge.source === candidate.id);
        const external = !!(candidate.data as MaterialNodeData).externalPort;
        const disconnected = !produced && !consumed;
        const internal = produced && consumed;
        // 新建的纯内部中间池仍留在折叠内部；叶子输入/输出（以及显式外部口）必须逐层晋升，
        // 否则求解会使用一个折叠状态下看不见、也无法配置的物质端口。
        if (!external && (disconnected || internal)) continue;
        boundaryNodeIds.add(candidate.id);
        if (!nodes.some((existing) => existing.id === candidate.id)) {
          promotedNodes.set(candidate.id, { ...candidate, selected: false, hidden: false });
        }
        if (produced) {
          const edge: Edge = {
            id: `fold:${node.id}:${candidate.id}:out`, source: node.id, target: candidate.id,
            type: 'rate', data: { fold: true },
          };
          promotedEdges.set(edge.id, edge);
        }
        if (consumed) {
          const edge: Edge = {
            id: `fold:${node.id}:${candidate.id}:in`, source: candidate.id, target: node.id,
            type: 'rate', data: { fold: true },
          };
          promotedEdges.set(edge.id, edge);
        }
      }
    }
    return {
      ...node,
      data: {
        ...data,
        subgraph: {
          ...subgraph,
          nodes: childNodes,
          edges: child.graph.edges,
          boundaryNodeIds: [...boundaryNodeIds],
        },
      } as FoldNodeData,
    };
  });
  const promotedEdgeIds = new Set(promotedEdges.keys());
  const nextEdges = [
    ...edges.filter((edge) => {
      if (promotedEdgeIds.has(edge.id)) return false;
      return !removedFoldEdgeIds.has(edge.id);
    }),
    ...promotedEdges.values(),
  ];
  const boundaryStillExposed = (items: AppNode[], boundaryId: string): boolean => items.some((candidate) => {
    const subgraph = foldSubgraphOf(candidate);
    return !!subgraph && (
      subgraph.boundaryNodeIds.includes(boundaryId)
      || boundaryStillExposed(subgraph.nodes as AppNode[], boundaryId)
    );
  });
  const retainedNodes = nextNodes.filter((candidate) => {
    if (!removedBoundaryNodeIds.has(candidate.id)) return true;
    if (candidate.data.kind === 'material' && keepMaterialNodeAfterPortChange(candidate.data)) return true;
    if (boundaryStillExposed(nextNodes, candidate.id)) return true;
    // 边界物质若在折叠外仍被其他过程使用（例如共享芯片池），只断开折叠视觉边，不删用户的外部连接。
    return nextEdges.some((edge) => edge.source === candidate.id || edge.target === candidate.id);
  });
  return {
    graph: {
      nodes: [...retainedNodes, ...promotedNodes.values()],
      edges: nextEdges,
    },
    updated,
  };
}

/** Update every copy of a shared fold-boundary id (root node + nested preview copies). */
function updateEveryGraphContainingNode(
  nodes: AppNode[],
  edges: Edge[],
  nodeId: string,
  updater: (graph: GraphBundle) => GraphBundle,
): { graph: GraphBundle; updated: boolean } {
  let graph = { nodes, edges };
  let updated = false;
  if (graph.nodes.some((node) => node.id === nodeId)) {
    graph = updater(graph);
    updated = true;
  }
  const nextNodes = graph.nodes.map((node) => {
    const subgraph = foldSubgraphOf(node);
    if (!subgraph) return node;
    const child = updateEveryGraphContainingNode(subgraph.nodes as AppNode[], subgraph.edges, nodeId, updater);
    if (!child.updated) return node;
    updated = true;
    return {
      ...node,
      data: {
        ...(node.data as FoldNodeData),
        subgraph: { ...subgraph, nodes: child.graph.nodes, edges: child.graph.edges },
      } as FoldNodeData,
    };
  });
  return { graph: { nodes: nextNodes, edges: graph.edges }, updated };
}

/**
 * 精确更新 groupPath 最深一层的直接子物质。折叠边界 id 会在根图和多个系统
 * 子图间共享，因此这里不能使用 mapNodesDeep 按 id 广播 foldPortDirection。
 */
function updateFoldMaterialBoundaryAtPath(
  nodes: AppNode[],
  groupPath: readonly string[],
  materialNodeId: string,
  direction: 'input' | 'output' | undefined,
  depth = 0,
): { nodes: AppNode[]; updated: boolean } {
  if (depth >= groupPath.length) return { nodes, updated: false };
  let updated = false;
  const nextNodes = nodes.map((node) => {
    if (node.id !== groupPath[depth] || node.data.kind !== 'group') return node;
    const data = node.data as FoldNodeData;
    const children = data.subgraph.nodes as AppNode[];
    if (depth < groupPath.length - 1) {
      const child = updateFoldMaterialBoundaryAtPath(
        children,
        groupPath,
        materialNodeId,
        direction,
        depth + 1,
      );
      if (!child.updated) return node;
      updated = true;
      return {
        ...node,
        data: {
          ...data,
          subgraph: { ...data.subgraph, nodes: child.nodes },
        } as FoldNodeData,
      };
    }

    const target = children.find((child) => child.id === materialNodeId && child.data.kind === 'material');
    if (!target || target.data.kind !== 'material') return node;
    const nextChildren = children.map((child) => {
      if (child.id !== materialNodeId || child.data.kind !== 'material') return child;
      const childData = child.data as MaterialNodeData;
      const { foldPortDirection: _previousDirection, ...withoutDirection } = childData;
      return {
        ...child,
        data: direction
          ? { ...withoutDirection, foldPortDirection: direction }
          : withoutDirection,
      };
    });
    const boundaryNodeIds = direction
      ? [...new Set([...data.subgraph.boundaryNodeIds, materialNodeId])]
      : data.subgraph.boundaryNodeIds;
    updated = true;
    return {
      ...node,
      data: {
        ...data,
        subgraph: { ...data.subgraph, nodes: nextChildren, boundaryNodeIds },
      } as FoldNodeData,
    };
  });
  return { nodes: updated ? nextNodes : nodes, updated };
}

function foldSubgraphAtPath(
  nodes: readonly AppNode[],
  groupPath: readonly string[],
): FoldSubgraph | undefined {
  let scopedNodes = nodes;
  let subgraph: FoldSubgraph | undefined;
  for (const groupId of groupPath) {
    const group = scopedNodes.find((node) => node.id === groupId && node.data.kind === 'group');
    if (!group || group.data.kind !== 'group') return undefined;
    subgraph = (group.data as FoldNodeData).subgraph;
    scopedNodes = subgraph.nodes as AppNode[];
  }
  return subgraph;
}

function createMemoryStorage(): StateStorage {
  const store = new Map<string, string>();
  return {
    getItem: (name) => store.get(name) ?? null,
    setItem: (name, value) => { store.set(name, value); },
    removeItem: (name) => { store.delete(name); },
  };
}

function createResilientStorage(): StateStorage {
  const memory = createMemoryStorage();
  let primary: Storage | null = null;
  try {
    primary = typeof globalThis.localStorage === 'undefined' ? null : globalThis.localStorage;
  } catch (error) {
    reportPersistenceStorageFailure(error);
  }
  if (!primary) return memory;

  let degraded = false;
  const degrade = (error: unknown) => {
    if (degraded) return;
    degraded = true;
    console.error('[persist] 浏览器存储不可用，已切换为内存存储:', error);
    reportPersistenceStorageFailure(error);
  };
  return {
    getItem: (name) => {
      if (degraded) return memory.getItem(name);
      try {
        const value = name === CANVAS_PERSIST_KEY ? readCanvasCache(primary) : primary.getItem(name);
        if (value != null) memory.setItem(name, value);
        return value;
      } catch (error) {
        degrade(error);
        return memory.getItem(name);
      }
    },
    setItem: (name, value) => {
      memory.setItem(name, value);
      if (degraded) return;
      try {
        primary.setItem(name, value);
      } catch (error) {
        degrade(error);
      }
    },
    removeItem: (name) => {
      memory.removeItem(name);
      if (degraded) return;
      try {
        primary.removeItem(name);
      } catch (error) {
        degrade(error);
      }
    },
  };
}

const persistStorage = createJSONStorage<PersistedCanvasState>(createResilientStorage);

let persistenceHydrationError: unknown = null;

/** 供应用启动门读取并清空上一次 hydrate 错误，避免 store 初始化期间反向引用 useStore。 */
export function consumePersistenceHydrationError(): unknown {
  const error = persistenceHydrationError;
  persistenceHydrationError = null;
  return error;
}

/** 物质流量条目：net>0 盈余、net<0 缺口；flow=吞吐量(流入/流出取大),用于中间物质显速率 */
export interface BalanceEntry {
  nodeId: string; // 物质节点 id —— 多系统模型下每个物质节点是独立池,按节点而非 materialId 索引
  materialId: string;
  net: number; // g/s，流入 − 流出
  flow: number; // g/s，max(流入, 流出) = 该物质的吞吐速率
  hasProducer: boolean; // 图中是否有产出它的过程（无 = 原料/储备）
  /** Certified actual external flows for explicit surplus policies, in native rates. */
  externalInput?: number;
  externalOutput?: number;
  surplus?: number;
}

/** 过约束冲突:互不相容的固定值。nodeIds=要高亮的节点(钉死的过程 + 固定值边界),messages=给用户的说明 */
export interface ConflictInfo {
  nodeIds: string[];
  messages: string[];
}

/** 虚拟池的转运账本；只有无送入端时的已求自动输入计入画布外部汇总。 */
export interface PoolBalanceEntry {
  poolNodeId: string;
  materialId: string;
  itemMaterial?: ItemMaterialBinding;
  deposited: number;
  withdrawn: number;
  net: number;
  determined: boolean;
  indeterminateReason?: IndeterminateReason;
  /** 自动源的总输入独立认证；各取出路线欠定时，总输入仍可能确定。 */
  autoInput?: {
    value: number;
    determined: boolean;
    indeterminateReason?: IndeterminateReason;
  };
}

/** 每个有向运输端点的求解流量，独立于该物质自己的外部结算。 */
export interface PoolPortEntry {
  edgeId: string;
  matNodeId: string;
  poolNodeId: string;
  poolName?: string;
  materialId: string;
  itemMaterial?: ItemMaterialBinding;
  role: 'deposit' | 'withdraw';
  value: number;
  determined: boolean;
  indeterminateReason?: IndeterminateReason;
}

/**
 * 整数分支搜索达到确定性节点预算时，当前连续解/候选解都只是内部进度，不能发布为画布结果。
 * 该状态和数学意义上的“欠定”不同：后者已经完成求解，只是可行解不唯一。
 */
export interface IntegerSearchIncompleteInfo {
  reason: 'integer-node-budget';
  exploredNodes: number;
  nodeBudget: number;
}

const INTEGER_SEARCH_INCOMPLETE_NOTICE_PREFIXES = ['整数搜索达到 ', 'Integer search reached '] as const;

function integerSearchIncompleteNotice(nodeBudget: number): string {
  return runtimeT(
    'interaction',
    'store.integerSearchIncomplete',
    '整数搜索达到 {{nodeBudget}} 个节点的运算上限，本次计算未完成；画布保持待求，请调整配置后重试',
    { nodeBudget },
  );
}

function clearIntegerSearchIncompleteNotice(notice: string | null): string | null {
  return notice && INTEGER_SEARCH_INCOMPLETE_NOTICE_PREFIXES.some((prefix) => notice.startsWith(prefix))
    ? null
    : notice;
}

function transportMigrationNotice(migration: CanvasTransportMigration | undefined): string | undefined {
  if (!migration) return undefined;
  if (migration.unresolvedTransportNodeIds.length > 0) {
    return runtimeT('interaction', 'store.transportDirectionRequired', '部分旧共享运输点无法确定方向；请在运输连接中选择“送入”或“取出”，原图和设置均已保留。');
  }
  if (migration.sharedTransportNodeIds.length > 0) {
    return runtimeT('interaction', 'store.transportSharedMigrated', '旧共享运输点已按连线恢复送入/取出方向，外部结算与温度仍属各节点。请核对方向：同池没有送入端才自动输入；有送入端（含零流量）就不自动补入。池不自动外排。');
  }
  if (migration.legacyTransportNodeIds.length > 0) {
    return runtimeT('interaction', 'store.transportMigrated', '旧运输点的方向与优先级已保留。同池没有送入端时自动输入；只要有送入端（含零流量）就仅用图内供给，缺额也不自动补入。池不自动外排；平衡断点需单独设置。');
  }
  return undefined;
}

/** Keep authored transport endpoints visible while numeric results are pending. */
function pendingPoolPortsOf(nodes: AppNode[]): PoolPortEntry[] {
  const ports = new Map<string, PoolPortEntry>();
  const visit = (items: readonly AppNode[]) => {
    for (const node of items) {
      if (node.data.kind === 'group') visit(node.data.subgraph.nodes as AppNode[]);
      if (node.data.kind !== 'material') continue;
      const data = normalizeTransportData(node.data);
      const transport = data.transport;
      if (!transport?.role) continue;
      ports.set(node.id, {
        edgeId: node.id, matNodeId: node.id,
        poolNodeId: `channel:${transport.channel}`, poolName: transport.channel,
        materialId: data.materialId, itemMaterial: data.itemMaterial,
        role: transport.role, value: 0, determined: false,
      });
    }
  };
  visit(nodes);
  return [...ports.values()];
}

/**
 * 节点数据同时承载用户求解意图和求解器缓存。未完成结果只能保留前者；否则详情面板、
 * 导出与折叠子图会在 solveDirty 的视觉遮罩之外继续泄漏旧台数或 Heat 反推温度。
 */
function invalidateSolverDerivedNodeValues(nodes: AppNode[]): AppNode[] {
  return mapNodesDeep(nodes, (node) => {
    if (node.data.kind === 'process') {
      const data = node.data as ProcessNodeData;
      const sourceData: ProcessNodeData = withoutLegacyBuildingMode({ ...data });
      let changed = data.mode !== undefined;
      const pinnedValid = data.pinned && data.count != null && Number.isFinite(data.count) && data.count > 0;
      const preservesFixedCount = processById.get(data.processId)?.entityId === SAP_TREE_ID;
      if (preservesFixedCount) {
        const sapTree = data.sapTree ?? DEFAULT_SAP_TREE_CONFIG;
        if (
          sourceData.count !== 1
          || sourceData.pinned !== true
          || sourceData.sapTree !== sapTree
          || sourceData.recipeIds?.length !== 1
          || sourceData.recipeIds[0] !== data.processId
        ) {
          sourceData.count = 1;
          sourceData.pinned = true;
          sourceData.sapTree = sapTree;
          sourceData.recipeIds = [data.processId];
          changed = true;
        }
      } else if (!pinnedValid) {
        if (sourceData.count != null) {
          delete sourceData.count;
          changed = true;
        }
        if (sourceData.pinned) {
          sourceData.pinned = false;
          changed = true;
        }
      }
      if (data.temperatureChange) {
        const temperatureChange = { ...data.temperatureChange };
        if (temperatureChange.fromCMode === 'fromHeat' && temperatureChange.fromC != null) {
          delete temperatureChange.fromC;
          changed = true;
        }
        if (temperatureChange.toCMode === 'fromHeat' && temperatureChange.toC != null) {
          delete temperatureChange.toC;
          changed = true;
        }
        if (changed) sourceData.temperatureChange = temperatureChange;
      }
      if (data.transition) {
        const transition = { ...data.transition };
        let transitionChanged = false;
        if (transition.fromCMode === 'fromHeat' && transition.fromC != null) {
          delete transition.fromC;
          transitionChanged = true;
        }
        if (transition.phaseCMode === 'fromHeat' && transition.phaseC != null) {
          delete transition.phaseC;
          transitionChanged = true;
        }
        if (transitionChanged) {
          sourceData.transition = transition;
          changed = true;
        }
      }
      return changed ? { ...node, data: sourceData } : node;
    }
    if (node.data.kind === 'material') {
      const data = node.data as MaterialNodeData;
      if ((data.temperature?.mode !== 'solve' && data.temperature?.mode !== 'variable') || data.temperature.valueC == null) return node;
      const { valueC: _derivedTemperature, ...temperature } = data.temperature;
      return { ...node, data: { ...data, temperature } };
    }
    return node;
  });
}

/**
 * Heat 反推会根据求得的温度替换温度变化节点的真实相态端口。搜索中途停止时不能直接
 * 返回上一次完整求解留下的 Steam/Salt 等端口；先按当前用户配置、但不带任何反推解，
 * 在各自所属（含折叠）图中重建动态热学端口，再投影成待求状态。
 */
function normalizePendingSolveGraph(nodes: AppNode[], edges: Edge[]): GraphBundle {
  const thermalProcessIds: string[] = [];
  const collect = (items: readonly AppNode[]) => {
    for (const node of items) {
      const subgraph = foldSubgraphOf(node);
      if (subgraph) collect(subgraph.nodes as AppNode[]);
      if (node.data.kind !== 'process') continue;
      const data = node.data as ProcessNodeData;
      const process = processById.get(data.processId);
      if (isTemperatureChangeProcessId(data.processId) || process?.kind === 'transition') {
        thermalProcessIds.push(node.id);
      }
    }
  };
  collect(nodes);

  let graph = { nodes: invalidateSolverDerivedNodeValues(nodes), edges };
  for (const processId of thermalProcessIds) {
    const updated = updateGraphContainingNode(
      graph.nodes,
      graph.edges,
      processId,
      ({ nodes: graphNodes, edges: graphEdges }) => {
        let synced = syncLockedTemperatureChanges(graphNodes, graphEdges, new Map());
        synced = syncLockedTransitions(synced.nodes, synced.edges);
        return syncSharedMaterialTemperatures(synced.nodes, synced.edges);
      },
      true,
    );
    graph = updated.graph;
  }
  return syncFoldVisualEdges(graph.nodes, graph.edges);
}

function pendingSolveDerivedState(nodes: AppNode[]) {
  return {
    balance: [] as BalanceEntry[],
    poolBalance: [] as PoolBalanceEntry[],
    poolPorts: pendingPoolPortsOf(nodes),
    solveTrace: EMPTY_SOLVER_TRACE,
    conflict: null as ConflictInfo | null,
    diagnostics: [] as AppDiagnostic[],
    undetermined: [] as string[],
    solveIncomplete: null as IntegerSearchIncompleteInfo | null,
  };
}

/**
 * 线性求解的只读解释侧车。它不进入存档，只保留玩家推导需要的实际运行规模与边总量；
 * UI 不直接展示这里的内部键，而是由计算文档映射成游戏术语。
 */
export interface SolverTrace {
  status: 'determined' | 'underdetermined' | 'conflict';
  verification?: SolveResult['verification'];
  materialSurplusIssues?: SolveResult['materialSurplusIssues'];
  materialSurplusBalances?: SolveResult['materialSurplusBalances'];
  nodeReasons?: Record<string, IndeterminateReason>;
  ignoredDriverFlows?: Array<IgnoredProcessPort & { edgeIds: string[]; net: number }>;
  processes: Record<string, {
    actualScale?: number;
    determined: boolean;
    indeterminateReason?: IndeterminateReason;
    capacity?: number;
    recipes: Array<{ key: string; value: number; determined: boolean; indeterminateReason?: IndeterminateReason }>;
    ignoredFlows?: Array<IgnoredProcessPort & { net: number }>;
  }>;
  edges: Record<string, {
    value?: number;
    determined: boolean;
    indeterminateReason?: IndeterminateReason;
    range?: { min: number; max: number };
    basis: 'single-recipe' | 'recipe-sum' | 'thermal-solved' | 'fixed-maintenance';
  }>;
}

export const EMPTY_SOLVER_TRACE: SolverTrace = {
  status: 'determined',
  processes: {},
  edges: {},
};

export type SolveStatus = 'idle' | 'queued' | 'running';

interface AppState {
  library: Library;
  /** 唯一实体源图。nodes/edges 仅为现有画布与编辑命令提供派生视图。 */
  sourceGraph: SystemSourceGraph;
  nodes: AppNode[];
  edges: Edge[];
  /** 开启时沿用既有的编辑后立即求解；关闭时只把结果标为待求。 */
  autoSolve: boolean;
  /** 是否显示画布上的自动计算快捷开关。 */
  showAutoSolveControl: boolean;
  setShowAutoSolveControl: (visible: boolean) => void;
  /** 是否显示画布顶部的灰色教学提示；关键状态与错误提示不受影响。 */
  showUsageHints: boolean;
  setShowUsageHints: (visible: boolean) => void;
  /** 源配置已变化、当前派生结果尚未重新计算。 */
  solveDirty: boolean;
  /** 浏览器后台求解任务状态；编辑会取消旧任务并计算最新输入。 */
  solveStatus: SolveStatus;
  /** 非 null 表示上一次整数搜索达到运算预算，当前输入仍处于待求，不能展示内部临时解。 */
  solveIncomplete: IntegerSearchIncompleteInfo | null;
  /** 玩家从根画布折叠卡片保存的个人系统库；与画布文档分离，但在本地浏览器持久化。 */
  userSystemTemplates: UserSystemTemplate[];
  /** 自动模块的轻量图上标签：模块本身仍由连通图派生，这里只存用户改过的名字。 */
  moduleLabels: ModuleLabels;
  balance: BalanceEntry[];
  /** 虚拟池逐(通道×物质)的吞吐；顶部仅汇总没有送入端时的已求自动输入。 */
  poolBalance: PoolBalanceEntry[];
  /** 隐藏管线/轨道逐边「端口」,供物质节点显示送入/取出指示器(像对外开口,不画边)。 */
  poolPorts: PoolPortEntry[];
  /** 求解后即时生成的数值来源侧车；不持久化、不进入撤销历史。 */
  solveTrace: SolverTrace;
  /** 非 null = 当前图存在过约束冲突,UI 应高亮 nodeIds 并提示 messages */
  conflict: ConflictInfo | null;
  /** 当前画布的结构化诊断；由 solveGraph 派生，不持久化、不进入撤销历史。 */
  diagnostics: AppDiagnostic[];
  /** 应用当前诊断中已验证的解决方案；返回 false 表示诊断或方案已经失效。 */
  applyDiagnosticRemedy: (diagnosticId: string, remedyId: string) => boolean;
  diagnosticFocus: { nodeId: string; groupPath: string[]; openSettings: boolean; revision: number } | null;
  inspectDiagnosticNode: (nodeId: string, openSettings: boolean) => boolean;
  /** 欠定(解不唯一)的节点 id —— 台数没被唯一定下的过程 / 流量没被定下的物质。UI 标琥珀,提示需再钉个值或加需求。 */
  undetermined: string[];
  /** 画布提示区的瞬时纯文字反馈。null=不显示；Toast 计时器显示 3 秒后清掉，不持久化。 */
  notice: string | null;
  setNotice: (msg: string | null) => void;
  /** 撤销栈：只存画布文档源数据，不存求解派生态/工具/选择。 */
  historyPast: CanvasSnapshot[];
  /** 还原栈：undo 后保留当前文档快照；一旦发生新文档变更即清空。 */
  historyFuture: CanvasSnapshot[];
  undo: () => void;
  redo: () => void;
  /** 把连续的文档写入合并成一条历史，用于拖拽和复合 UI 操作。 */
  beginHistoryBatch: () => void;
  endHistoryBatch: () => void;
  /** 当前激活的工具(右下角工具栏),默认 hand */
  tool: ToolKind;
  setTool: (t: ToolKind) => void;
  /** 正在画中画查看内部实现的折叠卡片 id。null=无。见 docs/fold-model.md */
  previewGroup: string | null;
  setPreviewGroup: (groupId: string | null) => void;
  /** 当前打开计算凭证的边。groupPath 为空表示主图，否则表示折叠卡片内部路径；纯运行态、不持久化。 */
  inspectedEdge: EdgeInspectionRef | null;
  inspectEdge: (ref: EdgeInspectionRef) => void;
  clearInspectedEdge: () => void;
  /** 按当前工具解释一次边点击：拖手=查看凭证，剪刀/优先级=执行原工具动作。 */
  activateEdge: (ref: EdgeInspectionRef, cutEnd?: 'source' | 'target') => void;
  /** 优先级工具当前选中的级别 1-9(点边即把该级别刷到边上),默认 9 */
  priorityLevel: number;
  setPriorityLevel: (n: number) => void;
  /** 原子删除画布节点与边：避免 React Flow 先删边、后删节点之间的求解重建刚删除的驱动端口。 */
  deleteCanvasElements: (nodeIds: readonly string[], edgeIds: readonly string[]) => void;
  onNodesChange: OnNodesChange<AppNode>;
  onEdgesChange: OnEdgesChange;
  onConnect: OnConnect;
  addMaterialNode: (materialId: string, position: XYPosition) => string;
  /** 放置一个只有稳定身份与可编辑名称的测试物质。 */
  addTestMaterialNode: (position: XYPosition) => string;
  /** 复制当前选中的物质节点：只复制节点本身与物质配置，不复制连线。返回新节点 id 列表。 */
  duplicateSelectedMaterialNodes: () => string[];
  /** 直接在画布上放一个转化过程节点（建造菜单拖入建筑/动物/植物/复制人）：建出其全部输入/输出物质并连线。会触发求解 */
  addProcessNode: (processId: string, position: XYPosition) => string;
  /** 放置一个纯名称测试驱动，并自动创建一入一出两个测试物质端口。 */
  addTestDriverNode: (position: XYPosition) => string;
  setTestMaterialName: (materialNodeId: string, name: string) => void;
  setTestDriverName: (processNodeId: string, name: string) => void;
  setTestDriverDiscrete: (processNodeId: string, discrete: boolean) => void;
  addTestDriverPort: (processNodeId: string, direction: TestDriverPortDirection) => string | undefined;
  setTestDriverPortAmount: (processNodeId: string, portId: string, amount: number) => void;
  setTestDriverPortMaterial: (processNodeId: string, portId: string, materialNodeId: string) => void;
  removeTestDriverPort: (processNodeId: string, portId: string) => void;
  /** 放置一套系统内置折叠图模板。返回折叠卡片 id。 */
  addSystemTemplate: (templateId: SystemTemplateId, position: XYPosition) => string | undefined;
  /** 把指定层的折叠卡片保存成独立快照。groupPath 为空表示根画布。 */
  saveFoldAsUserSystem: (groupId: string, groupPath?: readonly string[]) => string | undefined;
  /** 放置一个个人系统快照，递归重分配所有节点/边 id。返回新折叠卡片 id。 */
  addUserSystemTemplate: (templateId: string, position: XYPosition) => string | undefined;
  /** 从物质候选放置个人系统，并把指定的公开输入/输出端口原子合并到该物质。 */
  addUserSystemForMaterial: (
    templateId: string,
    materialNodeId: string,
    side: 'source' | 'dest',
    boundaryNodeId?: string,
  ) => string | undefined;
  /** 从物质候选放置内置系统，并把指定的公开端口原子合并到该物质。 */
  addBuiltinSystemForMaterial: (
    templateId: SystemTemplateId,
    materialNodeId: string,
    side: 'source' | 'dest',
    publicPortIndex?: number,
  ) => string | undefined;
  /** 从个人系统库删除模板；不影响已经放到画布的实例。 */
  deleteUserSystemTemplate: (templateId: string) => void;
  /** 为某物质节点添加「来源」：放一个产出它的过程在左侧并连线（过程 → 物质） */
  addSourceProcess: (materialNodeId: string, processId: string) => void;
  /** 为某物质节点添加「去处」：放一个消耗它的过程在右侧并连线（物质 → 过程） */
  addDestProcess: (materialNodeId: string, processId: string) => void;
  /** 从物质目录加驱动:落一个**裸节点 + 待配(pending)连接边**(不自动接全 I/O),节点爆红待选配方/配置覆盖该边。会触发求解。返回新过程节点 id(供调用方紧接着配配方/配置成合法)。 */
  addBareDriver: (materialNodeId: string, processId: string, side: 'source' | 'dest') => string | undefined;
  /** 按 Provider capability 的见证配置原子落子，并验证所选物质锚点与解释端口一致。 */
  addMaterialPlacementIntent: (materialNodeId: string, intent: MaterialPlacementIntent) => string | undefined;
  /** 把 Provider capability 最小应用到已有根画布驱动，并验证真实端口证据。 */
  applyMaterialPlacementIntentToNode: (materialNodeId: string, targetNodeId: string, intent: MaterialPlacementIntent) => MaterialCapabilityApplyResult;
  /** 蛋转化(自然失活→生蛋 / 孵化屠宰→肉,均+蛋壳):落一个隐形 hub 过程 + 蛋→hub(标转化名)+ hub→各产物(标速率)，渲染成中点分叉的驱动边。会触发求解 */
  addEggConversion: (eggNodeId: string, processId: string) => void;
  /** 为某物质加一条「驱动边」(material→material 隐式转化,如拟蛾死亡→拟种)：建出目标物质节点 + 一条 data.driver 边，不建过程节点 */
  addDriverEdge: (
    materialNodeId: string,
    transform: DriverTransform,
    /** source=当前物质是转化产物；dest=当前物质是转化原料。仅同物质转化必须显式区分。 */
    anchorSide?: 'source' | 'dest',
  ) => void;
  /** 合并两个同实体驱动节点：source 的配方并入 target(共用 target 的总台数)，重连边并删 source。会触发求解 */
  mergeProcessNodes: (targetId: string, sourceId: string) => void;
  /** 合并两个同名物质节点：source 的边重指到 target、删 source —— 两个系统(连通分量)就此连通。
   *  温度变化端点代表不同温度状态，不允许合并。会触发求解 */
  mergeMaterialNodes: (targetId: string, sourceId: string, groupPath?: readonly string[]) => void;
  /** 剪刀(对边):把这一条边的**物质端**从共享枢纽上剪下来,单独成一个同名物质节点(枢纽保留其余边)。一次只剪一条。会触发求解 */
  splitEdge: (edgeId: string, preferredEnd?: 'source' | 'target', groupPath?: readonly string[]) => void;
  /** 驱动整合(折叠,见 docs/fold-model.md):把当前框选(≥2,含 ≥1 驱动)聚合成一个 group 卡片;成员藏起、仍参与求解。返回新卡片 id 或 null。 */
  foldSelection: (name: string) => string | null;
  /** 展开 group 卡片:取消成员 hidden、删卡片 + 本组视觉边。groupPath 为空表示根画布。会触发求解 */
  unfoldGroup: (groupId: string, groupPath?: readonly string[]) => void;
  /** 改 group 卡片名 */
  renameGroup: (groupId: string, name: string) => void;
  /** 控制内部节点是否出现在折叠卡片摘要；不影响求解、边或详情配置。 */
  setFoldMemberCanvasVisible: (groupId: string, nodeId: string, visible: boolean) => void;
  /**
   * 设置某张折叠卡片内部物质的公开接口。接口方向只属于指定 groupPath，
   * 不会把数量钉死，也不会污染共享同一根物质的其它系统卡片。
   */
  setFoldMaterialBoundary: (
    groupPath: string | readonly string[],
    materialNodeId: string,
    setting: { mode: 'interface'; direction: 'input' | 'output' }
      | { mode: 'external'; port: MaterialExternalPort }
      | null,
  ) => void;
  /** 改 group 画中画内部布局；只影响预览/编辑子图，不移动外部画布上的边界物质。 */
  setFoldPreviewPositions: (groupPath: string | readonly string[], positions: Record<string, XYPosition>) => void;
  /** 改自动模块图上标签；label 为空时恢复自动命名。 */
  setModuleLabel: (moduleId: string, label: string | null) => void;
  /** 给某驱动节点配置「也跑这条同实体配方」：加入 extraRecipeIds 并建出该配方的物质边。会触发求解 */
  addRecipeToProcess: (procNodeId: string, processId: string) => void;
  /** 从某驱动节点移除一条配方：删它独占的物质边、唯一关联的物质一并删（≥2 条配方时才可）。会触发求解 */
  removeRecipeFromProcess: (procNodeId: string, processId: string) => void;
  /** 设某条边的优先级 1-9(高=先吃满,残余落低优先);5=默认(存 undefined,不显示)。非强制,只给需要的边设。会触发求解 */
  setEdgePriority: (edgeId: string, priority: number) => void;
  /** 设置某驱动节点的多配方排序(越靠前越优先,残余溢出到后续配方)。会触发求解 */
  setRecipeOrder: (procNodeId: string, recipeIds: string[]) => void;
  /** 设物质节点的对外开口 externalPort：{mode:'pin',value}(带符号净值,负=输入/正=输出) / {mode:'balance'} / null 清除。会触发求解 */
  setExternalPort: (materialNodeId: string, port: MaterialExternalPort | null, preserveSettlement?: boolean) => void;
  /** 设置物质节点的已有库存总量（kg/kcal/个等单位词）；undefined/非正数清除。只影响派生供应周期，不触发求解。 */
  setMaterialStockAmount: (materialNodeId: string, stockAmount: number | undefined) => void;
  setMaterialSurplusPolicy: (materialNodeId: string, policy: MaterialSurplusPolicy | null) => void;
  setMaterialSettlement: (materialNodeId: string, mode: MaterialSettlement) => void;
  /** 送入节点 → 虚拟池 → 取出节点；无送入端时池自动输入，已有送入端时守恒。 */
  setMaterialTransport: (materialNodeId: string, transport: NonNullable<MaterialNodeData['transport']> | null) => void;
  /** 为多主要元素物品选择实际材料；上游 recipe/prefab 锁定的节点不走此入口。 */
  setItemMaterial: (materialNodeId: string, primaryElementId: string | null) => void;
  /** 设物质状态温度：solve(独立待求) / fixed / variable(具名共享待求) / ignore。 */
  setMaterialTemperature: (materialNodeId: string, config: MaterialTemperatureConfig | null) => void;
  /** 按名称设置物质的温度关系；同名自动共享，首次出现时自动生成内部身份。 */
  setTemperatureVariableName: (materialNodeId: string, name: string) => string | undefined;
  /** @deprecated 兼容旧调用；新代码使用 setTemperatureVariableName。 */
  createTemperatureVariable: (materialNodeId: string, name: string) => string | undefined;
  /** 将物质分配给画布中已有的温度变量。 */
  assignTemperatureVariable: (materialNodeId: string, variableId: string) => void;
  /** 重命名温度变量；稳定 ID 与所有成员关系保持不变。 */
  renameTemperatureVariable: (variableId: string, name: string) => void;
  /** 清除所有节点/连线选中（关闭详情面板、返回建造菜单） */
  deselectAll: () => void;
  /** 普通配方驱动是否把 Heat 输入接入平衡；专用热驱动走各自配置。 */
  setRecipeHeatMode: (procNodeId: string, mode: 'normal' | 'ignore') => void;
  /** 钉死某过程的台数/人数（如"养 N 个复制人"）；undefined 解除。会触发反向求解 */
  setProcessCount: (procNodeId: string, count: number | undefined) => void;
  setProcessPortIgnored: (procNodeId: string, port: IgnoredProcessPort, ignored: boolean) => void;
  setDriverPortIgnored: (ref: EdgeInspectionRef, direction: 'input' | 'output', nodeId: string, ignored: boolean) => void;
  /** @deprecated 单食物兼容入口；新代码使用 setProcessFoods。 */
  setProcessFood: (procNodeId: string, foodId: string | undefined) => void;
  /** 复制人食物配方：按顺序设置多种可替代食物，直接生成具体食物输入边。 */
  setProcessFoods: (procNodeId: string, foodIds: string[]) => void;
  /** 复制人「饥饿」难度：设 calorieSetting + 按倍率缩放食物输入边速率。会触发求解 */
  setDuplicantCalories: (procNodeId: string, settingId: string) => void;
  /** 标准复制人自身需求与共享医疗娱乐配置。设施选择投影为普通“设施使用”事件输出。 */
  setDuplicantConfig: (procNodeId: string, config: DuplicantConfig) => void;
  /** 仿生人自身需求与共享医疗娱乐配置。设施选择投影为普通“设施使用”事件输出。 */
  setBionicConfig: (procNodeId: string, config: BionicConfig) => void;
  /** 设施节点运行条件（光照/共享人数）；设施本身输入普通“设施使用”事件。 */
  setDuplicantFacilityConfig: (procNodeId: string, config: DuplicantFacilityRuntimeConfig) => void;
  /** 小动物牧场配置：按 config 算出各端口速率(critterPorts)，增删/更新食物·产物·蛋·肉的物质边。会触发求解 */
  setCritterConfig: (procNodeId: string, config: CritterConfig) => void;
  /** 间歇泉配置：quick 拖条或 game 分析面板输入。按 geyserPorts 对账 I/O(增产、相变、调谐料按实际喷发占比平均)并重解。 */
  setGeyserConfig: (procNodeId: string, cfg: Partial<GeyserConfig>) => void;
  /** 辐射粒子发生器配置：按采样格辐射强度对账辐射粒子输出。 */
  setRocketConfig: (procNodeId: string, config: Partial<RocketConfig>) => void;
  setRadboltGeneratorConfig: (procNodeId: string, config: RadboltGeneratorConfig) => void;
  /** 人力发电机配置：按长期平均运行率同步更新电力与复制人工时展示。 */
  setManualGeneratorConfig: (procNodeId: string, config: ManualGeneratorConfig) => void;
  setRobotEnergyConfig: (procNodeId: string, config: RobotEnergyConfig) => void;
  /** 藻类箱配置：光照仅提高氧气；环境 CO₂ 是不门控主转换的可选输入。 */
  setAlgaeHabitatConfig: (procNodeId: string, config: AlgaeHabitatConfig) => void;
  /** 制冰机配置：入口水温决定吞吐，输出可在冰和雪之间切换。 */
  setIceMachineConfig: (procNodeId: string, config: IceMachineNodeConfig) => void;
  setDataMinerConfig: (procNodeId: string, config: DataMinerNodeConfig) => void;
  /** 间歇泉地质调谐台数 0-5(叠加增产/温度/耗料)。= setGeyserConfig({tuners})。 */
  setGeyserTuners: (procNodeId: string, tuners: number) => void;
  /** 蒸汽涡轮配置：真实建筑（蒸汽→水+电+涡轮废热）。 */
  setSteamTurbineConfig: (procNodeId: string, config: SteamTurbineNodeConfig) => void;
  /** 研究性反应堆配置：直接热量或按入口水温核算 400°C 蒸汽。 */
  setResearchReactorConfig: (procNodeId: string, config: ResearchReactorNodeConfig) => void;
  /** 地热热泵配置：液体组成/温度与 1–3 个地热排气口。 */
  setGeothermalHeatPumpConfig: (procNodeId: string, config: GeothermalHeatPumpNodeConfig) => void;
  /** 发电机电控站调校：Buff 激活时 +50%，长期计入安装空窗，并按安装台数对账微芯片维护输入。 */
  setGeneratorTuneConfig: (procNodeId: string, config: GeneratorTuneConfig) => void;
  /** 电控站制片配置：精炼金属种类、制作者机械属性与光照。 */
  setPowerControlStationConfig: (procNodeId: string, config: PowerControlStationNodeConfig) => void;
  /** 农业站制肥配置：制作者机械属性与工作格光照。 */
  setFarmStationConfig: (procNodeId: string, config: FarmStationNodeConfig) => void;
  /** 通用人工配方：设置操作者属性、光照与实验室工作区，并刷新所有批次端口。 */
  setManualWorkConfig: (procNodeId: string, config: ManualWorkConfig) => void;
  /** 液体加热器配置：常规/高功率模式同步改变耗电与总产热。 */
  setLiquidTepidizerConfig: (procNodeId: string, config: LiquidTepidizerNodeConfig) => void;
  /** 液冷机热搬运配置：冷却剂、流量；冷端 Heat 输入，热端 Heat 输出，同时耗电。 */
  setHeatTransferConfig: (procNodeId: string, config: HeatTransferNodeConfig) => void;
  /** 温度变化驱动过程配置：同步目标温度与显热端口。 */
  setTemperatureChangeConfig: (procNodeId: string, config: TemperatureChangeNodeConfig) => void;
  /** 相变配置：输入温度/相变温度，并按显热生成 Heat 输入或输出端口。 */
  setTransitionConfig: (procNodeId: string, config: TransitionNodeConfig) => void;
  /** 植物种植配置：按 config 算出各端口速率(plantPorts)，增删/更新浇水·施肥·作物·副产·种子·外壳的物质边。会触发求解 */
  setPlantConfig: (procNodeId: string, config: PlantConfig) => void;
  /** 试验体52B配置：固定 1 棵，按所选食物能量密度/优先级对账食物→树液端口。会触发求解 */
  setSapTreeConfig: (procNodeId: string, config: SapTreeConfig) => void;
  /** 把某小动物节点整体换成它的变体物种（如 好吃哈奇→石壳哈奇）：用于非稳态饲料的「改用变种节点」。保留台数/配置/食物。会触发求解 */
  switchCritterEntity: (procNodeId: string, morphEntityId: string) => void;
  /** 反向求解：从有目标的物质/钉死的过程出发，沿生产树算各过程台数，并把连线改为总流量 */
  solve: () => void;
  /** 设置画布级自动计算偏好；重新开启时会立即补算尚未计算的修改。 */
  setAutoSolve: (enabled: boolean) => void;
  /** 无视自动计算偏好，立即执行一次完整求解。 */
  calculateNow: (options?: SolveGraphOptions) => void;
  /** 导出当前画布为 JSON 字符串(nodes+edges,清掉选中/拖拽运行时标记)。供「保存到文件」。 */
  exportCanvas: () => string;
  /** 从 JSON 文本导入画布(替换 nodes+edges、顶 id 计数防撞、重解)。非画布文件 → 抛错。前开发期不做向后兼容。 */
  importCanvas: (text: string) => void;
  /** 重置画布:清空所有节点与连线(不动已保存的文件)。 */
  resetCanvas: () => void;
}

// 连通分量:从 anchorId 沿所有边(含边界边)可达的节点 id 集合。
// 多系统模型:一个连通分量 = 一个独立系统/模块;跨分量的同名物质 = 两个独立池。
function componentOf(nodes: AppNode[], edges: Edge[], anchorId: string): Set<string> {
  const adj = new Map<string, string[]>();
  const link = (a: string, b: string) => { (adj.get(a) ?? adj.set(a, []).get(a)!).push(b); };
  for (const e of edges) if (!isRetiredBiologicalHeatEdge(e)) { link(e.source, e.target); link(e.target, e.source); }
  const seen = new Set<string>([anchorId]);
  const stack = [anchorId];
  while (stack.length) {
    const cur = stack.pop()!;
    for (const nb of adj.get(cur) ?? []) if (!seen.has(nb)) { seen.add(nb); stack.push(nb); }
  }
  return seen;
}

// 复用/新建物质节点。scope 限定「只复用本连通分量内的同名物质」——多系统模型下,别的系统的同名物质
// 不会被牵连(各自独立池)。不传 scope 表示当前操作明确需要全图复用；新建节点并入 scope,供同一次建图后续端口复用。
const materialNodeIdentityKey = (data: MaterialNodeData): string => (
  itemMaterialIdentityKey(data.materialId, data.itemMaterial)
);

const materialNodeData = (
  materialId: string,
  itemMaterial?: ItemMaterialBinding,
): MaterialNodeData => withDefaultMaterialSurplusPolicy({
  kind: 'material',
  materialId,
  ...(itemMaterial ? { itemMaterial } : {}),
});

const markNodeForAutoPlacement = (
  nodes: AppNode[],
  nodeId: string,
  autoPlacement: AutoPlacementMeta,
): AppNode[] => nodes.map((node) => (
  node.id === nodeId ? { ...node, autoPlacement } : node
));

/** 自动放置只服务于节点第一次出现在根画布时；折叠快照和系统模板不得保存它。 */
const withoutAutoPlacement = (node: AppNode): AppNode => {
  const { autoPlacement: _autoPlacement, ...stableNode } = node;
  return stableNode as AppNode;
};

const bindMaterialNode = (
  nodes: AppNode[],
  nodeId: string,
  itemMaterial: ItemMaterialBinding | undefined,
): AppNode[] => !itemMaterial ? nodes : nodes.map((node) => (
  node.id === nodeId && node.data.kind === 'material'
    ? { ...node, data: { ...(node.data as MaterialNodeData), itemMaterial } }
    : node
));

const ensureMaterialNode = (
  nodes: AppNode[],
  materialId: string,
  position: XYPosition,
  scope?: Set<string>,
  itemMaterial?: ItemMaterialBinding,
): [AppNode[], string] => {
  const candidates = nodes.filter((node) => (
    node.data.kind === 'material'
    && (node.data as MaterialNodeData).materialId === materialId
    && (!scope || scope.has(node.id))
  ));
  if (itemMaterial) {
    const desiredKey = itemMaterialIdentityKey(materialId, itemMaterial);
    const exact = candidates.find((node) => materialNodeIdentityKey(node.data as MaterialNodeData) === desiredKey);
    if (exact) return [nodes, exact.id];
    const unlocked = candidates.find((node) => !effectiveItemMaterialBinding(materialId, (node.data as MaterialNodeData).itemMaterial));
    if (unlocked) return [bindMaterialNode(nodes, unlocked.id, itemMaterial), unlocked.id];
  } else {
    const unlocked = candidates.find((node) => !effectiveItemMaterialBinding(materialId, (node.data as MaterialNodeData).itemMaterial));
    if (unlocked) return [nodes, unlocked.id];
    if (candidates.length === 1) return [nodes, candidates[0].id];
  }
  const id = nextId('mat');
  scope?.add(id);
  return [[...nodes, {
    id,
    type: 'material',
    position,
    data: materialNodeData(materialId, itemMaterial),
  }], id];
};

// 同物质状态转换（温度变化、挖掘等）不能复用当前物质节点，否则会形成
// material→自身的自环，并在求解 rates 对象中让输入/输出系数互相覆盖。
const appendDetachedMaterialNode = (
  nodes: AppNode[],
  materialId: string,
  position: XYPosition,
  scope?: Set<string>,
  itemMaterial?: ItemMaterialBinding,
): [AppNode[], string] => {
  const id = nextId('mat');
  scope?.add(id);
  return [[...nodes, {
    id,
    type: 'material',
    position,
    data: materialNodeData(materialId, itemMaterial),
  }], id];
};

// 同一过程若既输入又输出同一种物质（典型：液冷机 Heat 冷端→热端），必须拆成两个同名物质节点；
// 否则 ensureMaterialNode 会复用同一个 Heat 池，导致搬运关系在同一点原地抵消。
const ensurePortMaterialNode = (
  nodes: AppNode[],
  edges: Edge[],
  procNodeId: string,
  materialId: string,
  dir: 'in' | 'out',
  position: XYPosition,
  scope?: Set<string>,
  splitSameMaterial = false,
  itemMaterial?: ItemMaterialBinding,
  reuseSplitMaterial = false,
): [AppNode[], string] => {
  // 同一分量里可以合法存在多个同名物质池。给已有过程补配方时，优先复用已经
  // 直接连到该过程、方向也一致的端口。气液泵是同物质拆池的输送过程，仍需复用
  // MaterialDetail 预先落下的同方向 pending 锚点，避免额外生成第三个同名节点；
  // 温度变化等状态过程则保持独立，不能复用上游的同名温度状态。
  if (!splitSameMaterial || reuseSplitMaterial) {
    const connectedMaterialNodeId = edges.find((edge) => (
      dir === 'in' ? edge.target === procNodeId : edge.source === procNodeId
    ) && (() => {
      const nodeId = dir === 'in' ? edge.source : edge.target;
      const node = nodes.find((candidate) => candidate.id === nodeId);
      if (node?.data.kind !== 'material' || (node.data as MaterialNodeData).materialId !== materialId || (scope && !scope.has(node.id))) return false;
      if (!itemMaterial) return true;
      const current = effectiveItemMaterialBinding(materialId, (node.data as MaterialNodeData).itemMaterial);
      return !current || current.primaryElementId === itemMaterial.primaryElementId;
    })())?.[dir === 'in' ? 'source' : 'target'];
    if (connectedMaterialNodeId) return [bindMaterialNode(nodes, connectedMaterialNodeId, itemMaterial), connectedMaterialNodeId];
  }

  if (materialId !== 'Heat' && !splitSameMaterial) {
    return ensureMaterialNode(nodes, materialId, position, scope, itemMaterial);
  }
  const blocked = new Set<string>();
  for (const e of edges) {
    const oppositeMatNodeId = dir === 'in'
      ? (e.source === procNodeId ? e.target : undefined)
      : (e.target === procNodeId ? e.source : undefined);
    if (!oppositeMatNodeId) continue;
    const n = nodes.find((nn) => nn.id === oppositeMatNodeId);
    if (n?.data.kind === 'material' && (n.data as MaterialNodeData).materialId === materialId) blocked.add(oppositeMatNodeId);
  }
  if (splitSameMaterial) {
    const external = materialId === 'Heat'
      ? nodes.find((n) => (
        n.data.kind === 'material' &&
        (n.data as MaterialNodeData).materialId === materialId &&
        !!(n.data as MaterialNodeData).externalPort &&
        (!scope || scope.has(n.id)) &&
        !blocked.has(n.id)
      ))
      : undefined;
    if (external) return [nodes, external.id];
    if (reuseSplitMaterial && materialId !== 'Heat') {
      const existing = nodes.find((node) => (
        node.data.kind === 'material'
        && (node.data as MaterialNodeData).materialId === materialId
        && (!scope || scope.has(node.id))
        && !blocked.has(node.id)
      ));
      if (existing) return [bindMaterialNode(nodes, existing.id, itemMaterial), existing.id];
    }
    return createMaterialNode(nodes, materialId, position, scope, itemMaterial);
  }
  const existing = nodes.find((n) => (
    n.data.kind === 'material' &&
    (n.data as MaterialNodeData).materialId === materialId &&
    (!scope || scope.has(n.id)) &&
    !blocked.has(n.id)
  ));
  if (existing) return [bindMaterialNode(nodes, existing.id, itemMaterial), existing.id];
  const id = nextId('mat');
  scope?.add(id);
  return [[...nodes, {
    id,
    type: 'material',
    position,
    data: materialNodeData(materialId, itemMaterial),
  }], id];
};

// 速率标签：连续过程显示「千克/周期」（单台/只），相变显示「相变」
const rnd = (n: number) => Math.round(n * 10) / 10;
const rateLabel = (rate: number, continuous: boolean, materialId?: string): string => (continuous ? perCycleLabel(rate, materialId) : '相变');
// 物质→物质转化的「比值」显示(无周期概念):每 1 单位 source → 多少 target。
//  · 同单位:统一显示百分比，包含质量守恒 1:1 的 100%。
//  · 不同单位(蛋个→壳kg):显「x 单位tgt/单位src」(=1 也显,因单位不同本身就是比值)。
const convRatioSub = (srcMatId: string, tgtMatId: string, ratio: number): string | undefined => {
  const su = flowUnitWord(srcMatId), tu = flowUnitWord(tgtMatId);
  const perSrc = flowDisplayValue(tgtMatId, flowToGs(srcMatId, 1) * ratio);
  if (su === tu) return normalizedPortPercentage(ratio);
  return `${perSrc} ${tu}/${su}`;
};
type TemperatureMergeState = 'compatible' | 'different' | 'different-variables' | 'variable-constrained';

const mergeTemperatureState = (
  nodes: AppNode[],
  edges: Edge[],
  targetId: string,
  sourceId: string,
  materialId: string,
): TemperatureMergeState => {
  const targetNode = nodes.find((node) => node.id === targetId && node.data.kind === 'material');
  const sourceNode = nodes.find((node) => node.id === sourceId && node.data.kind === 'material');
  const targetConfig = targetNode?.data.kind === 'material'
    ? (targetNode.data as MaterialNodeData).temperature
    : undefined;
  const sourceConfig = sourceNode?.data.kind === 'material'
    ? (sourceNode.data as MaterialNodeData).temperature
    : undefined;
  const targetVariable = validTemperatureVariableRef(targetConfig) ? targetConfig : undefined;
  const sourceVariable = validTemperatureVariableRef(sourceConfig) ? sourceConfig : undefined;
  if (targetVariable && sourceVariable
    && normalizeTemperatureVariableName(targetVariable.variableName)
      !== normalizeTemperatureVariableName(sourceVariable.variableName)) {
    return 'different-variables';
  }
  if (targetVariable || sourceVariable) {
    const other = targetVariable ? sourceConfig : targetConfig;
    if (other?.mode === 'fixed' || other?.mode === 'default' || other?.mode === 'ignore') {
      return 'variable-constrained';
    }
    return 'compatible';
  }
  const targetTemp = materialStateTemperature(nodes, edges, targetId, materialId);
  const sourceTemp = materialStateTemperature(nodes, edges, sourceId, materialId);
  if (targetTemp == null && sourceTemp == null) return 'compatible';
  if (targetTemp == null || sourceTemp == null) return 'compatible';
  return Math.abs(targetTemp - sourceTemp) <= 0.05 ? 'compatible' : 'different';
};

const mergedTemperatureConfig = (
  targetConfig: MaterialTemperatureConfig | undefined,
  sourceConfig: MaterialTemperatureConfig | undefined,
): MaterialTemperatureConfig | undefined => {
  if (validTemperatureVariableRef(targetConfig)) return targetConfig;
  if (validTemperatureVariableRef(sourceConfig)) return sourceConfig;
  const rank = (config: MaterialTemperatureConfig | undefined): number => {
    if (!config) return 0;
    if (config.mode === 'fixed') return 4;
    if (config.mode === 'default') return 3;
    if (config.mode === 'solve') return 2;
    return 1;
  };
  return rank(sourceConfig) > rank(targetConfig) ? sourceConfig : targetConfig;
};

const temperatureMergeFailureNotice = (
  scope: 'system' | 'capability' | 'merge',
  state: Exclude<TemperatureMergeState, 'compatible'>,
): string => {
  if (state === 'different-variables') {
    return runtimeT(
      'interaction',
      `store.${scope}.temperatureVariableMismatch`,
      scope === 'system'
        ? '系统端口与当前物质使用不同的温度变量，请先改为同一变量'
        : '两个物质使用不同的温度变量，请先改为同一变量',
    );
  }
  if (state === 'variable-constrained') {
    return runtimeT(
      'interaction',
      `store.${scope}.temperatureVariableConstraint`,
      scope === 'system'
        ? '系统端口的温度变量不能直接与固定、默认或忽略温度合并，请先统一温度设置'
        : '温度变量不能直接与固定、默认或忽略温度合并，请先统一温度设置',
    );
  }
  return runtimeT(
    'interaction',
    `store.${scope}.temperatureMismatch`,
    scope === 'system'
      ? '系统端口与当前物质温度不同，不能连接'
      : '两个同名物质温度不同，不能连接',
  );
};
const createMaterialNode = (
  nodes: AppNode[],
  materialId: string,
  position: XYPosition,
  scope?: Set<string>,
  itemMaterial?: ItemMaterialBinding,
): [AppNode[], string] => {
  const id = nextId('mat');
  scope?.add(id);
  return [[...nodes, {
    id,
    type: 'material',
    position,
    data: materialNodeData(materialId, itemMaterial),
  }], id];
};
const flowEdge = (source: string, target: string, rate: number, continuous: boolean, materialId?: string): Edge => ({
  id: nextId('e'), source, target, type: 'rate', animated: false,
  data: { label: rateLabel(rate, continuous, materialId), rate, continuous }, // rate=单台速率，solve 时算总流量
});

const testMaterialNode = (
  id: string,
  position: XYPosition,
  name: string,
  createdForPortId?: string,
): AppNode => ({
  id,
  type: 'material',
  position,
  data: withDefaultMaterialSurplusPolicy({
    kind: 'material',
    materialId: testMaterialIdForNode(id),
    testMaterial: {
      schemaVersion: TEST_NODE_SCHEMA_VERSION,
      name: normalizeTestNodeName(name, '测试物质'),
      ...(createdForPortId ? { createdForPortId } : {}),
    },
  }),
});

const testPortFlowEdge = (
  processNodeId: string,
  materialNode: AppNode,
  port: { id: string; direction: TestDriverPortDirection; amount: number },
): Edge => {
  const materialId = (materialNode.data as MaterialNodeData).materialId;
  const rate = flowToGs(materialId, port.amount);
  const source = port.direction === 'input' ? materialNode.id : processNodeId;
  const target = port.direction === 'input' ? processNodeId : materialNode.id;
  return {
    id: nextId('e'),
    source,
    target,
    type: 'rate',
    animated: false,
    data: {
      testPort: { id: port.id },
      rate,
      continuous: true,
      label: flowLabel(materialId, rate, ' · 每份驱动'),
    },
  };
};

function removeUnusedAutoTestMaterial(
  nodes: AppNode[],
  edges: Edge[],
  materialNodeId: string,
  portId: string,
): AppNode[] {
  const node = nodes.find((candidate) => candidate.id === materialNodeId);
  if (node?.data.kind !== 'material') return nodes;
  const data = node.data as MaterialNodeData;
  if (data.testMaterial?.createdForPortId !== portId || keepMaterialNodeAfterPortChange(data)) return nodes;
  if (edges.some((edge) => edge.source === materialNodeId || edge.target === materialNodeId)) return nodes;
  return nodes.filter((candidate) => candidate.id !== materialNodeId);
}
const thermalPortEdgeData = (materialId: string, dir: 'in' | 'out'): Record<string, unknown> | undefined =>
  materialId === 'Heat' ? { thermalSide: dir === 'in' ? '吸热' : '放热' } : undefined;
const newTransitionNodeConfig = (processId: string): TransitionNodeConfig => ({
  heatMode: defaultTransitionHeatMode(processId),
});
const recipePortEdgeData = (port: ProcPort, continuous: boolean, dir: 'in' | 'out'): Record<string, unknown> => ({
  label: rateLabel(port.rate, continuous, port.materialId),
  rate: port.rate,
  continuous,
  pending: undefined,
  temperatureC: dir === 'out' && Number.isFinite(port.temperatureC) ? Number(port.temperatureC) : undefined,
  fixedProducerTemperature: dir === 'out' && Number.isFinite(port.temperatureC) ? true : undefined,
  ...thermalPortEdgeData(port.materialId, dir),
});

// 在 (cx,cy) 放一个转化过程节点：建出它的【全部输入】(左) 和【全部输出】(右)，含副产物；同物质节点复用
function placeProcess(
  nodes: AppNode[],
  edges: Edge[],
  proc: Process,
  cx: number,
  cy: number,
  scope?: Set<string>,
  preferredPort?: { materialNodeId: string; materialId: string; dir: 'in' | 'out' },
) {
  const procData: ProcessNodeData = proc.entityId === SAP_TREE_ID
    ? { kind: 'process', processId: proc.id, recipeIds: [proc.id], sapTree: DEFAULT_SAP_TREE_CONFIG, count: 1, pinned: true }
    : proc.entityId === FARM_STATION_ENTITY_ID
      ? { kind: 'process', processId: proc.id, recipeIds: [proc.id], farmStation: { ...DEFAULT_FARM_STATION_CONFIG } }
    : {
        kind: 'process',
        processId: proc.id,
        recipeIds: [proc.id],
        ...(proc.kind === 'transition' ? { transition: newTransitionNodeConfig(proc.id) } : {}),
        ...(isServiceVisitProcess(proc) ? { duplicantFacility: { serviceScaleVersion: 2 as const } } : {}),
      };
  const procNode: AppNode = { id: nextId('proc'), type: 'process', position: { x: cx, y: cy }, data: procData };
  const effective = effectiveManualRecipePorts(proc, procData.manualWork);
  const isFluidPump = !!fluidPumpSpecForProcessId(proc.id);
  const knownNodeIds = new Set(nodes.map((node) => node.id));
  scope?.add(procNode.id);
  let newNodes: AppNode[] = [...nodes, procNode];
  const newEdges: Edge[] = [];
  const fanY = (i: number, n: number) => cy + (i - (n - 1) / 2) * 80;
  // 全部输入：物质 → 过程（左侧）
  effective.inputs.forEach((inp, i) => {
    const splitSameMaterial = isFluidPump && effective.outputs.some((out) => out.materialId === inp.materialId);
    const portScope = isFluidPump && preferredPort?.dir === 'out' && preferredPort.materialId === inp.materialId && scope
      ? new Set([...scope].filter((id) => id !== preferredPort.materialNodeId))
      : scope;
    const [n2, mId] = ensurePortMaterialNode(newNodes, newEdges, procNode.id, inp.materialId, 'in', { x: cx - 320, y: fanY(i, effective.inputs.length) }, portScope, splitSameMaterial, inp.itemMaterial, isFluidPump);
    newNodes = n2;
    const e = flowEdge(mId, procNode.id, inp.rate, proc.continuous, inp.materialId);
    newEdges.push({ ...e, data: { ...(e.data as object), ...recipePortEdgeData(inp, proc.continuous, 'in') } });
    if (!knownNodeIds.has(mId)) {
      newNodes = markNodeForAutoPlacement(newNodes, mId, { anchorId: procNode.id, edgeId: e.id, direction: 'left' });
      knownNodeIds.add(mId);
    }
  });
  // 全部输出：过程 → 物质（右侧，副产物也建出来）
  effective.outputs.forEach((out, i) => {
    const splitSameMaterial = isFluidPump && effective.inputs.some((inp) => inp.materialId === out.materialId);
    const portScope = isFluidPump && preferredPort?.dir === 'in' && preferredPort.materialId === out.materialId && scope
      ? new Set([...scope].filter((id) => id !== preferredPort.materialNodeId))
      : scope;
    const [n2, mId] = ensurePortMaterialNode(newNodes, newEdges, procNode.id, out.materialId, 'out', { x: cx + 320, y: fanY(i, effective.outputs.length) }, portScope, splitSameMaterial, out.itemMaterial, isFluidPump);
    newNodes = n2;
    const e = flowEdge(procNode.id, mId, out.rate, proc.continuous, out.materialId);
    newEdges.push({ ...e, data: { ...(e.data as object), ...recipePortEdgeData(out, proc.continuous, 'out') } });
    if (!knownNodeIds.has(mId)) {
      newNodes = markNodeForAutoPlacement(newNodes, mId, { anchorId: procNode.id, edgeId: e.id, direction: 'right' });
      knownNodeIds.add(mId);
    }
  });
  if (preferredPort) {
    const anchorEdge = newEdges.find((edge) => (
      preferredPort.dir === 'out'
        ? edge.source === procNode.id && edge.target === preferredPort.materialNodeId
        : edge.source === preferredPort.materialNodeId && edge.target === procNode.id
    ));
    if (anchorEdge) {
      newNodes = markNodeForAutoPlacement(newNodes, procNode.id, {
        anchorId: preferredPort.materialNodeId,
        edgeId: anchorEdge.id,
        direction: preferredPort.dir === 'out' ? 'left' : 'right',
      });
    }
  }
  const connectedEdges = [...edges, ...newEdges];
  return {
    nodes: newNodes,
    edges: [...bindCalculationEvidenceRefs(newNodes, connectedEdges, procNode.id)],
    procId: procNode.id,
  };
}

// 给【已存在】的过程节点补一条配方的输入/输出物质节点 + 连边（去重：同一物质已连则不重复连）。
// 用于合并/配置配方：往一个驱动节点上再加一条同实体配方时，建出它新增物质的边。
function wireRecipe(nodes: AppNode[], edges: Edge[], procNodeId: string, pos: XYPosition, proc: Process, scope?: Set<string>) {
  let newNodes = nodes;
  let newEdges = edges;
  const processNode = nodes.find((node) => node.id === procNodeId);
  const processData = processNode?.data.kind === 'process'
    ? processNode.data as ProcessNodeData
    : undefined;
  const effective = effectiveManualRecipePorts(proc, processData?.manualWork);
  const isFluidPump = !!fluidPumpSpecForProcessId(proc.id);
  const inputs = processData?.heatMode === 'ignore'
    ? effective.inputs.filter((port) => port.materialId !== 'Heat')
    : effective.inputs;
  const fanY = (i: number, n: number) => pos.y + (i - (n - 1) / 2) * 80;
  const edgeId = (s: string, t: string) => newEdges.find((e) => e.source === s && e.target === t)?.id;
  inputs.forEach((inp, i) => {
    const splitSameMaterial = isFluidPump && effective.outputs.some((out) => out.materialId === inp.materialId);
    const [n2, mId] = ensurePortMaterialNode(newNodes, newEdges, procNodeId, inp.materialId, 'in', { x: pos.x - 320, y: fanY(i, inputs.length) }, scope, splitSameMaterial, inp.itemMaterial, isFluidPump);
    const created = !newNodes.some((node) => node.id === mId);
    newNodes = n2;
    const existingEdgeId = edgeId(mId, procNodeId);
    if (existingEdgeId) {
      newEdges = newEdges.map((e) =>
        e.id === existingEdgeId ? { ...e, data: { ...(e.data as object), ...recipePortEdgeData(inp, proc.continuous, 'in') } } : e,
      );
    } else {
      const e = flowEdge(mId, procNodeId, inp.rate, proc.continuous, inp.materialId);
      newEdges = [...newEdges, { ...e, data: { ...(e.data as object), ...recipePortEdgeData(inp, proc.continuous, 'in') } }];
      if (created) newNodes = markNodeForAutoPlacement(newNodes, mId, { anchorId: procNodeId, edgeId: e.id, direction: 'left' });
    }
  });
  effective.outputs.forEach((out, i) => {
    const splitSameMaterial = isFluidPump && inputs.some((inp) => inp.materialId === out.materialId);
    const [n2, mId] = ensurePortMaterialNode(newNodes, newEdges, procNodeId, out.materialId, 'out', { x: pos.x + 320, y: fanY(i, effective.outputs.length) }, scope, splitSameMaterial, out.itemMaterial, isFluidPump);
    const created = !newNodes.some((node) => node.id === mId);
    newNodes = n2;
    const existingEdgeId = edgeId(procNodeId, mId);
    if (existingEdgeId) {
      newEdges = newEdges.map((e) =>
        e.id === existingEdgeId ? { ...e, data: { ...(e.data as object), ...recipePortEdgeData(out, proc.continuous, 'out') } } : e,
      );
    } else {
      const e = flowEdge(procNodeId, mId, out.rate, proc.continuous, out.materialId);
      newEdges = [...newEdges, { ...e, data: { ...(e.data as object), ...recipePortEdgeData(out, proc.continuous, 'out') } }];
      if (created) newNodes = markNodeForAutoPlacement(newNodes, mId, { anchorId: procNodeId, edgeId: e.id, direction: 'right' });
    }
  });
  return { nodes: newNodes, edges: newEdges };
}

// 合并一对同名物质节点:drop 的边重指到 keep,去重(同向重复只留一条)、删自环;边界边各自保留。
function mergeMaterialPair(nodes: AppNode[], edges: Edge[], keepId: string, dropId: string): { nodes: AppNode[]; edges: Edge[] } {
  const isBoundary = (e: Edge) => !!(e.data as { boundary?: boolean })?.boundary;
  const seen = new Set<string>();
  const newEdges = edges
    .map((e) => {
      if (e.source === dropId) return { ...e, source: keepId };
      if (e.target === dropId) return { ...e, target: keepId };
      return e;
    })
    .filter((e) => {
      if (isBoundary(e)) return true;        // 外部桩各自独立,不去重
      if (e.source === e.target) return false;
      const key = `${e.source}>${e.target}`;
      if (seen.has(key)) return false;
      seen.add(key);
      return true;
    });
  return { nodes: nodes.filter((n) => n.id !== dropId), edges: newEdges };
}

function materialExternalPortsEqual(
  left: MaterialExternalPort,
  right: MaterialExternalPort,
): boolean {
  if (left.mode !== right.mode) return false;
  if (left.mode === 'pin' && right.mode === 'pin') {
    if (left.value !== right.value) return false;
    if (!left.source || !right.source) return left.source === right.source;
    return left.source.schemaVersion === right.source.schemaVersion
      && left.source.materialId === right.source.materialId
      && left.source.unit === right.source.unit
      && left.source.displayValue === right.source.displayValue;
  }
  if (left.mode === 'balance' && right.mode === 'balance') {
    return left.dir === right.dir && left.priority === right.priority;
  }
  if (left.mode === 'pool' && right.mode === 'pool') {
    return left.role === right.role
      && left.pool === right.pool
      && left.priority === right.priority;
  }
  return false;
}

/**
 * 两个折叠系统的公开端口合并时，根画布最终只保留一个物质 id；所有引用
 * 被删除 id 的子图也必须同步改用保留 id，否则卡片会留下失效 boundaryNodeId。
 */
function remapFoldBoundaryIdentity(
  nodes: AppNode[],
  keepId: string,
  dropId: string,
  keepData: MaterialNodeData,
): AppNode[] {
  const { foldPortDirection: _rootOnlyDirection, ...sharedMaterialData } = keepData;
  const dataWithLocalDirection = (
    current: MaterialNodeData,
    fallbackDirection?: 'input' | 'output',
  ): MaterialNodeData => {
    const direction = current.foldPortDirection ?? fallbackDirection;
    return direction
      ? { ...sharedMaterialData, foldPortDirection: direction }
      : { ...sharedMaterialData };
  };
  const remapEdges = (edges: Edge[]): Edge[] => {
    const seen = new Set<string>();
    return edges
      .map((edge) => ({
        ...edge,
        source: edge.source === dropId ? keepId : edge.source,
        target: edge.target === dropId ? keepId : edge.target,
      }))
      .filter((edge) => {
        if (edge.source === edge.target) return false;
        const key = `${edge.source}>${edge.target}|${(edge.data as { fold?: boolean } | undefined)?.fold ? 'fold' : 'real'}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
  };

  return nodes.map((node) => {
    const subgraph = foldSubgraphOf(node);
    if (!subgraph || node.data.kind !== 'group') return node;
    const boundaryUsesKeep = subgraph.boundaryNodeIds.includes(keepId);
    const boundaryUsesDrop = subgraph.boundaryNodeIds.includes(dropId);
    let children = remapFoldBoundaryIdentity(subgraph.nodes as AppNode[], keepId, dropId, keepData);
    if (boundaryUsesKeep || boundaryUsesDrop) {
      const keepChild = children.find((child) => child.id === keepId && child.data.kind === 'material');
      const dropChild = children.find((child) => child.id === dropId && child.data.kind === 'material');
      const keepDirection = keepChild?.data.kind === 'material'
        ? (keepChild.data as MaterialNodeData).foldPortDirection
        : undefined;
      const dropDirection = dropChild?.data.kind === 'material'
        ? (dropChild.data as MaterialNodeData).foldPortDirection
        : undefined;
      const fallbackDirection = boundaryUsesKeep ? keepDirection ?? dropDirection : dropDirection ?? keepDirection;
      const alreadyHasKeep = !!keepChild;
      children = children.flatMap((child) => {
        if (child.id !== dropId) {
          return child.id === keepId && child.data.kind === 'material'
            ? [{ ...child, data: dataWithLocalDirection(child.data as MaterialNodeData, fallbackDirection) } as AppNode]
            : [child];
        }
        return alreadyHasKeep
          ? []
          : child.data.kind === 'material'
            ? [{ ...child, id: keepId, data: dataWithLocalDirection(child.data as MaterialNodeData, fallbackDirection) } as AppNode]
            : [];
      });
    }
    const boundaryNodeIds = [...new Set(subgraph.boundaryNodeIds.map((id) => (id === dropId ? keepId : id)))];
    return {
      ...node,
      data: {
        ...(node.data as FoldNodeData),
        subgraph: {
          ...subgraph,
          nodes: children,
          edges: remapEdges(subgraph.edges),
          boundaryNodeIds,
          ports: subgraph.ports?.map((port) => ({
            ...port, materialNodeId: port.materialNodeId === dropId ? keepId : port.materialNodeId,
          })).filter((port, index, ports) => ports.findIndex((other) => other.materialNodeId === port.materialNodeId) === index),
        },
      } as FoldNodeData,
    };
  });
}

function foldBoundaryDirectionOf(nodes: readonly AppNode[], boundaryId: string): 'input' | 'output' | undefined {
  for (const node of nodes) {
    const subgraph = foldSubgraphOf(node);
    if (!subgraph) continue;
    if (subgraph.boundaryNodeIds.includes(boundaryId)) {
      const child = (subgraph.nodes as AppNode[]).find((candidate) => candidate.id === boundaryId);
      if (child?.data.kind === 'material') {
        const direction = (child.data as MaterialNodeData).foldPortDirection;
        if (direction) return direction;
      }
    }
    const nested = foldBoundaryDirectionOf(subgraph.nodes as AppNode[], boundaryId);
    if (nested) return nested;
  }
  return undefined;
}

/**
 * 把刚实例化系统的公开边界接到用户已有物质时，已有节点始终是主身份。
 * 这与画布上的普通拖拽合并不同：系统边界携带的是模板默认值，不能反过来覆盖
 * 用户节点的 externalPort、位置与稳定 id。
 */
function attachSystemBoundaryToAnchor(
  nodes: AppNode[],
  edges: Edge[],
  anchorId: string,
  boundaryId: string,
): GraphBundle | undefined {
  if (anchorId === boundaryId) return { nodes, edges };
  const anchor = nodes.find((node) => node.id === anchorId && node.data.kind === 'material');
  const boundary = nodes.find((node) => node.id === boundaryId && node.data.kind === 'material');
  if (!anchor || !boundary || anchor.data.kind !== 'material' || boundary.data.kind !== 'material') return undefined;
  const anchorData = anchor.data as MaterialNodeData;
  const boundaryData = boundary.data as MaterialNodeData;
  if (materialNodeIdentityKey(anchorData) !== materialNodeIdentityKey(boundaryData)) return undefined;
  if (mergeTemperatureState(nodes, edges, anchorId, boundaryId, anchorData.materialId) !== 'compatible') return undefined;
  const mergedTemperature = mergedTemperatureConfig(anchorData.temperature, boundaryData.temperature);

  // 旧节点已有明确外部口时以它为准；只有未配置的裸节点才继承模板的公开 balance 口。
  const boundaryFoldPortDirection = foldBoundaryDirectionOf(nodes, boundaryId)
    ?? boundaryData.foldPortDirection;
  const { foldPortDirection: _boundaryRootDirection, ...boundaryDataWithoutDirection } = boundaryData;
  const { foldPortDirection: anchorFoldPortDirection, ...anchorDataWithoutDirection } = anchorData;
  const mergedDataWithoutDirection: MaterialNodeData = {
    ...boundaryDataWithoutDirection,
    ...anchorDataWithoutDirection,
    ...(anchorData.externalPort ?? boundaryData.externalPort
      ? { externalPort: anchorData.externalPort ?? boundaryData.externalPort }
      : {}),
    ...(mergedTemperature
      ? { temperature: mergedTemperature }
      : {}),
    ...(anchorData.itemMaterial ?? boundaryData.itemMaterial
      ? { itemMaterial: anchorData.itemMaterial ?? boundaryData.itemMaterial }
      : {}),
  };
  // foldPortDirection 描述的是某张折叠卡片的公开口，而不是共享根物质的全局属性。
  // 子图副本保留模板方向；根节点只保留锚点自己原先已有的方向，避免连接系统时
  // 悄悄改写用户物质节点，也避免该方向污染共用同一物质的其他折叠卡片。
  const rootKeepData: MaterialNodeData = anchorFoldPortDirection
    ? { ...mergedDataWithoutDirection, foldPortDirection: anchorFoldPortDirection }
    : mergedDataWithoutDirection;
  const childKeepData: MaterialNodeData = boundaryFoldPortDirection
    ? { ...mergedDataWithoutDirection, foldPortDirection: boundaryFoldPortDirection }
    : mergedDataWithoutDirection;
  const merged = mergeMaterialPair(nodes, edges, anchorId, boundaryId);
  const withStableAnchor = merged.nodes.map((node) => (
    node.id === anchorId
      ? withoutAutoPlacement({ ...node, position: { ...anchor.position }, data: rootKeepData })
      : node
  ));
  return {
    nodes: remapFoldBoundaryIdentity(withStableAnchor, anchorId, boundaryId, childKeepData),
    edges: merged.edges,
  };
}

type DesiredPort = {
  materialId: string;
  rate: number;
  dir: 'in' | 'out';
  itemMaterial?: ItemMaterialBinding;
  edgeData?: Record<string, unknown>;
  split?: boolean;
};

function desiredDuplicantProviderPorts(
  process: Process,
  nodeData: Partial<ProcessNodeData>,
): Map<string, DesiredPort> {
  const projection = projectDuplicantProviderMaterialPorts(process, nodeData);
  const selectedFoods = new Set(duplicantFoodIdsOf(nodeData));
  const hasAlternativeFoods = selectedFoods.size > 1;
  const desired = new Map<string, DesiredPort>();
  for (const port of projection.inputs) {
    desired.set(`${port.materialId}|in`, {
      materialId: port.materialId,
      rate: port.rate,
      dir: 'in',
      itemMaterial: port.itemMaterial,
      ...(selectedFoods.has(port.materialId) ? { edgeData: { food: true, maxAlternative: hasAlternativeFoods } } : {}),
    });
  }
  for (const port of projection.outputs) {
    desired.set(`${port.materialId}|out`, { materialId: port.materialId, rate: port.rate, dir: 'out' });
  }
  return desired;
}

function desiredBionicPorts(config: BionicConfig): Map<string, DesiredPort> {
  const ports = bionicPorts(config);
  const desired = new Map<string, DesiredPort>();
  for (const port of ports.inputs) {
    desired.set(`${itemMaterialIdentityKey(port.materialId, port.itemMaterial)}|in`, {
      materialId: port.materialId,
      rate: port.rate,
      dir: 'in',
      itemMaterial: port.itemMaterial,
    });
  }
  for (const port of ports.outputs) {
    desired.set(`${itemMaterialIdentityKey(port.materialId, port.itemMaterial)}|out`, {
      materialId: port.materialId,
      rate: port.rate,
      dir: 'out',
      itemMaterial: port.itemMaterial,
    });
  }
  return desired;
}

// 端口对账（驱动节点配置变更通用）：按物品 id + 主要元素 + 方向增删/更新本节点的物质边，
//  删除因此孤立的物质节点；并把 dataPatch 合并进本节点 data。配方边的标签由随后的 solve() 按单位重算。
function reconcilePorts(
  nodes: AppNode[], edges: Edge[], procNode: AppNode,
  desired: Map<string, DesiredPort>,
  dataPatch: Partial<ProcessNodeData>,
): { nodes: AppNode[]; edges: Edge[]; scope: Set<string> } {
  const procNodeId = procNode.id;
  desired = projectDesiredPortRatesFromProvider(desired, {
    ...(procNode.data as ProcessNodeData),
    ...dataPatch,
  });
  const nextData = { ...(procNode.data as ProcessNodeData), ...dataPatch };
  desired = new Map([...desired].filter(([, port]) => !isProcessPortIgnored(nextData, {
    ...port, direction: port.dir === 'in' ? 'input' : 'output',
  })));
  const isBoundary = (e: Edge) => !!(e.data as { boundary?: boolean })?.boundary;
  const materialDataOfNode = (id: string): MaterialNodeData | undefined => {
    const n = nodes.find((nn) => nn.id === id);
    return n?.data.kind === 'material' ? n.data as MaterialNodeData : undefined;
  };
  const currentByKey = new Map<string, { edgeId: string; matNodeId: string; materialId: string; itemMaterial?: ItemMaterialBinding; dir: 'in' | 'out'; preserve: boolean }>();
  for (const e of edges) {
    if (isBoundary(e) || isRetiredBiologicalHeatEdge(e)) continue;
    let matNodeId: string | undefined, dir: 'in' | 'out' | undefined;
    if (e.target === procNodeId) { matNodeId = e.source; dir = 'in'; }
    else if (e.source === procNodeId) { matNodeId = e.target; dir = 'out'; }
    else continue;
    const materialData = materialDataOfNode(matNodeId);
    const ed = e.data as { pending?: boolean; generatorTuneMaintenance?: boolean } | undefined;
    if (materialData) currentByKey.set(`${materialNodeIdentityKey(materialData)}|${dir}`, {
      edgeId: e.id,
      matNodeId,
      materialId: materialData.materialId,
      itemMaterial: effectiveItemMaterialBinding(materialData.materialId, materialData.itemMaterial),
      dir,
      preserve: !!ed?.pending || !!ed?.generatorTuneMaintenance,
    });
  }
  const desiredValues = [...desired.values()];
  const matches = (port: DesiredPort, current: { materialId: string; itemMaterial?: ItemMaterialBinding; dir: 'in' | 'out' }): boolean => (
    port.materialId === current.materialId
    && port.dir === current.dir
    && (!port.itemMaterial || !current.itemMaterial || port.itemMaterial.primaryElementId === current.itemMaterial.primaryElementId)
  );
  let newNodes = nodes.map((n) => (n.id === procNodeId ? { ...n, data: { ...n.data, ...dataPatch } as AppNodeData } : n));
  let newEdges = edges;
  const scope = componentOf(nodes, edges, procNodeId);
  for (const [, info] of currentByKey) {                       // ① 删不再需要的端口边 + 孤立物质节点(待配 pending 边保留=尚未覆盖的期望)
    if (desiredValues.some((port) => matches(port, info)) || (info.preserve && !isProcessPortIgnored(nextData, {
      ...info, direction: info.dir === 'in' ? 'input' : 'output',
    }))) continue;
    newEdges = newEdges.filter((e) => e.id !== info.edgeId);
    const matNode = newNodes.find((n) => n.id === info.matNodeId);
    const materialData = matNode?.data.kind === 'material' ? matNode.data as MaterialNodeData : undefined;
    const keepMaterialNode = !!materialData && keepMaterialNodeAfterPortChange(materialData);
    if (!keepMaterialNode && !newEdges.some((e) => e.source === info.matNodeId || e.target === info.matNodeId)) {
      newNodes = newNodes.filter((n) => n.id !== info.matNodeId);
    }
  }
  const nIn = [...desired.values()].filter((d) => d.dir === 'in').length;
  const nOut = [...desired.values()].filter((d) => d.dir === 'out').length;
  let iIn = 0, iOut = 0;
  for (const [, d] of desired) {                                  // ② 增/更新需要的端口（左入右出，竖向扇开）
    // 无论端口是旧的还是本次新增，都要占据完整期望列表中的一个索引。
    // 否则“节点建好后再加端口”会把新端口错放到第一个扇出位置，
    // 随后被旧端口碰撞规则水平推到很远。
    const idx = d.dir === 'in' ? iIn++ : iOut++;
    const n = d.dir === 'in' ? nIn : nOut;
    const dy = (idx - (n - 1) / 2) * 110;
    const cur = [...currentByKey.values()].find((current) => matches(d, current));
    // edgeData：调用方可注入额外边数据（如温度语义）；并入末尾覆盖默认 label。缺省 = 普通流量边。
    if (cur && newNodes.some((n) => n.id === cur.matNodeId)) {
      // 主要材料由产出端锁定。相变输入携带的 itemMaterial 只用于身份校验，
      // 不能把用户的 manual 锁定伪装成 recipe/prefab 来源。
      if (d.dir === 'out') newNodes = bindMaterialNode(newNodes, cur.matNodeId, d.itemMaterial);
      newEdges = newEdges.map((e) =>
        e.id === cur.edgeId ? (() => {
          const data = { ...(e.data as Record<string, unknown>) };
          delete data.temperatureC;
          delete data.fixedProducerTemperature;
          delete data.thermalSide;
          delete data.thermalPending;
          return { ...e, data: { ...data, rate: d.rate, label: perCycleLabel(d.rate, d.materialId), continuous: true, pending: undefined, ...(d.edgeData ?? {}) } };
        })() : e,
      );
    } else {
      const dx = d.dir === 'in' ? -320 : 320;
      const nodeIdsBeforePlacement = new Set(newNodes.map((node) => node.id));
      const [nn, matNodeId] = ensurePortMaterialNode(newNodes, newEdges, procNodeId, d.materialId, d.dir, { x: procNode.position.x + dx, y: procNode.position.y + dy }, scope, !!d.split, d.itemMaterial);
      newNodes = nn;
      const e = d.dir === 'in' ? flowEdge(matNodeId, procNodeId, d.rate, true, d.materialId) : flowEdge(procNodeId, matNodeId, d.rate, true, d.materialId);
      newEdges = [...newEdges, d.edgeData ? { ...e, data: { ...(e.data as object), ...d.edgeData } } : e];
      if (!nodeIdsBeforePlacement.has(matNodeId)) {
        newNodes = markNodeForAutoPlacement(newNodes, matNodeId, {
          anchorId: procNodeId,
          edgeId: e.id,
          direction: d.dir === 'in' ? 'left' : 'right',
        });
      }
    }
  }
  return {
    nodes: newNodes,
    edges: [...bindCalculationEvidenceRefs(newNodes, newEdges, procNodeId)],
    scope,
  };
}

/** Configuration-specific synchronizers may rebuild ports; apply the user's
 * port policy before compiling the graph, including nested systems. */
function pruneIgnoredProcessPorts(nodes: AppNode[], edges: Edge[]): GraphBundle {
  const nested = nodes.map((node) => {
    if (node.data.kind !== 'group') return node;
    const graph = node.data.subgraph;
    const pruned = pruneIgnoredProcessPorts(graph.nodes as AppNode[], graph.edges);
    if (pruned.nodes === graph.nodes && pruned.edges === graph.edges) return node;
    return { ...node, data: { ...node.data, subgraph: { ...graph, ...pruned } } } as AppNode;
  });
  const nestedChanged = nested.some((node, index) => node !== nodes[index]);
  if (!nested.some((node) => node.data.kind === 'process' && node.data.ignoredPorts?.length)) {
    return { nodes: nestedChanged ? nested : nodes, edges };
  }
  const byId = new Map(nested.map((node) => [node.id, node]));
  const detached = new Set<string>();
  const keptEdges = edges.filter((edge) => {
    if (isRetiredBiologicalHeatEdge(edge)) return true;
    const source = byId.get(edge.source);
    const target = byId.get(edge.target);
    const process = source?.data.kind === 'process' ? source : target?.data.kind === 'process' ? target : undefined;
    const material = source?.data.kind === 'material' ? source : target?.data.kind === 'material' ? target : undefined;
    if (process?.data.kind !== 'process' || material?.data.kind !== 'material') return true;
    if (!isProcessPortIgnored(process.data, {
      materialId: material.data.materialId, itemMaterial: material.data.itemMaterial,
      direction: process.id === edge.source ? 'output' : 'input',
    })) return true;
    detached.add(material.id);
    return false;
  });
  const connected = new Set(keptEdges.flatMap((edge) => [edge.source, edge.target]));
  if (detached.size === 0) return { nodes: nestedChanged ? nested : nodes, edges };
  return {
    nodes: nested.filter((node) => !detached.has(node.id) || connected.has(node.id)
      || (node.data.kind === 'material' && keepMaterialNodeAfterPortChange(node.data))),
    edges: keptEdges,
  };
}

/**
 * 已保存的熏制配方统一按当前目录重建端口。这样旧图中由 b:Smoker#0 创建的
 * CO₂ 边会原位改绑到真实熏制配方，未曾选择伪配方的旧熏炉也会补出同步 CO₂。
 */
function migrateSmokerRecipePorts(nodes: AppNode[], edges: Edge[]): GraphBundle {
  let nextNodes = nodes;
  let nextEdges = edges;
  bumpIdCounterFrom(nextNodes, nextEdges);
  const smokerNodeIds = nextNodes.flatMap((node) => {
    if (node.data.kind !== 'process') return [];
    const data = node.data as ProcessNodeData;
    const process = processById.get(data.processId);
    return process?.entityId === SMOKER_ID && (data.recipeIds?.length ?? 0) > 0 ? [node.id] : [];
  });

  for (const nodeId of smokerNodeIds) {
    const processNode = nextNodes.find((node) => node.id === nodeId && node.data.kind === 'process');
    if (!processNode || processNode.data.kind !== 'process') continue;
    const data = processNode.data as ProcessNodeData;
    const recipeIds = uniqueStrings(data.recipeIds ?? []).filter((id) => (
      processById.get(id)?.entityId === SMOKER_ID
    ));
    if (recipeIds.length === 0) continue;
    const desired = new Map<string, DesiredPort>();
    for (const recipeId of recipeIds) {
      const recipe = processById.get(recipeId);
      if (!recipe) continue;
      const ports = effectiveManualRecipePorts(recipe, data.manualWork);
      for (const input of ports.inputs) {
        desired.set(`${input.materialId}|in`, {
          materialId: input.materialId,
          rate: input.rate,
          dir: 'in',
          ...(input.itemMaterial ? { itemMaterial: input.itemMaterial } : {}),
        });
      }
      for (const output of ports.outputs) {
        desired.set(`${output.materialId}|out`, {
          materialId: output.materialId,
          rate: output.rate,
          dir: 'out',
          ...(output.itemMaterial ? { itemMaterial: output.itemMaterial } : {}),
        });
      }
    }
    const recipeOrder = compactRecipeOrder([
      ...(data.recipeOrder ?? []),
      ...recipeIds,
    ].filter((id) => recipeIds.includes(id)));
    const reconciled = reconcilePorts(nextNodes, nextEdges, processNode, desired, {
      processId: recipeIds.includes(data.processId) ? data.processId : recipeIds[0],
      recipeIds,
      recipeOrder,
    });
    nextNodes = reconciled.nodes;
    nextEdges = reconciled.edges;
  }
  return { nodes: nextNodes, edges: nextEdges };
}

function desiredCritterMaterialPorts(critterId: string, config: CritterConfig): Map<string, DesiredPort> {
  const ports = critterPorts(critterId, config);
  const desired = new Map<string, DesiredPort>();
  for (const port of ports.inputs) {
    desired.set(`${port.materialId}|in`, { materialId: port.materialId, rate: port.rate, dir: 'in' });
  }
  for (const port of ports.outputs) {
    desired.set(`${port.materialId}|out`, { materialId: port.materialId, rate: port.rate, dir: 'out' });
  }
  return desired;
}

/** Recompute context before persisting or solving; imported derived flags are never trusted. */
function syncSweetleEggChanceContext(nodes: AppNode[], edges: Edge[]): GraphBundle {
  const sweetles = allNodesDeep(nodes).filter((node) => node.data.kind === 'process'
    && !!node.data.critter && processById.get(node.data.processId)?.entityId === 'DivergentBeetle');
  if (sweetles.length === 0) return { nodes, edges };
  const flat = flattenFoldSubgraphs(nodes, edges);
  if (findAmbiguousProcessPorts(flat.nodes, flat.edges).length > 0) return { nodes, edges };
  const tended = sweetlesTendingGrubfruit(flat.nodes, flat.edges);
  let graph = { nodes, edges };
  for (const sweetle of sweetles) {
    const data = sweetle.data as ProcessNodeData;
    const config = data.critter!;
    const enabled = tended.has(sweetle.id);
    if (!!config.sweetleTendingGrubfruit === enabled) continue;
    const next = { ...config, sweetleTendingGrubfruit: enabled };
    graph = updateGraphContainingNode(graph.nodes, graph.edges, sweetle.id, ({ nodes, edges }) => {
      const current = nodes.find((node) => node.id === sweetle.id)!;
      return reconcilePorts(nodes, edges, current, desiredCritterMaterialPorts('DivergentBeetle', next), { critter: next });
    }, true).graph;
  }
  return graph;
}

/**
 * v6 兼容迁移：已配置的蛋生动物若缺少自补充蛋壳端口，按当前权威模型补齐。
 * 只在端口缺失或速率不一致时调用全端口对账，正常新画布重复恢复不会新增节点/边。
 */
function migrateCritterReplacementEggShellOutputs(nodes: AppNode[], edges: Edge[]): GraphBundle {
  let nextNodes = nodes;
  let nextEdges = edges;
  bumpIdCounterFrom(nextNodes, nextEdges);
  const configuredCritterIds = nextNodes.flatMap((node) => {
    if (node.data.kind !== 'process') return [];
    const data = node.data as ProcessNodeData;
    const process = processById.get(data.processId);
    return process?.kind === 'critter' && data.critter ? [node.id] : [];
  });

  for (const nodeId of configuredCritterIds) {
    const processNode = nextNodes.find((node) => node.id === nodeId && node.data.kind === 'process');
    if (!processNode || processNode.data.kind !== 'process') continue;
    const data = processNode.data as ProcessNodeData;
    const process = processById.get(data.processId);
    if (!process || process.kind !== 'critter' || !data.critter) continue;
    const ports = critterPorts(process.entityId, data.critter);
    const shellPort = ports.outputs.find((port) => port.materialId === 'EggShell');
    if (!shellPort) continue;
    const existing = nextEdges.find((edge) => (
      edge.source === nodeId && materialIdOfNode(nextNodes, edge.target) === 'EggShell'
    ));
    const existingRate = (existing?.data as { rate?: number } | undefined)?.rate;
    if (existingRate != null && Math.abs(existingRate - shellPort.rate) <= 1e-9 * Math.max(1, Math.abs(shellPort.rate))) {
      continue;
    }
    const reconciled = reconcilePorts(
      nextNodes,
      nextEdges,
      processNode,
      desiredCritterMaterialPorts(process.entityId, data.critter),
      { critter: data.critter },
    );
    nextNodes = reconciled.nodes;
    nextEdges = reconciled.edges;
  }
  return { nodes: nextNodes, edges: nextEdges };
}

/**
 * 调校芯片是发电机的常驻维护口，不属于任一燃料配方。
 * 单独对账这一条边，避免切换调校时误删发电机的燃料/产物端口；
 * 同时也会收敛旧图或节点合并造成的重复芯片边。
 */
function reconcileGeneratorTuneMaintenancePort(
  nodes: AppNode[],
  edges: Edge[],
  procNode: AppNode,
  config: GeneratorTuneConfig,
): GraphBundle {
  const normalized = normalizeGeneratorTuneConfig(config);
  const procNodeId = procNode.id;
  const materialIdOf = (nodeId: string): string | undefined => {
    const node = nodes.find((candidate) => candidate.id === nodeId);
    return node?.data.kind === 'material' ? (node.data as MaterialNodeData).materialId : undefined;
  };
  const chipEdges = edges.filter((edge) => (
    edge.target === procNodeId
    && materialIdOf(edge.source) === POWER_STATION_TOOLS_MATERIAL_ID
    && !(edge.data as { boundary?: boolean } | undefined)?.boundary
  ));
  let newNodes = nodes.map((node) => node.id === procNodeId
    ? { ...node, data: { ...node.data, generatorTune: normalized } as AppNodeData }
    : node);
  let newEdges = edges;

  if (!normalized.enabled) {
    const removedIds = new Set(chipEdges.map((edge) => edge.id));
    const candidateMaterialIds = new Set(chipEdges.map((edge) => edge.source));
    newEdges = newEdges.filter((edge) => !removedIds.has(edge.id));
    newNodes = newNodes.filter((node) => (
      !candidateMaterialIds.has(node.id)
      || newEdges.some((edge) => edge.source === node.id || edge.target === node.id)
      || (node.data.kind === 'material' && keepMaterialNodeAfterPortChange(node.data))
    ));
    return { nodes: newNodes, edges: newEdges };
  }

  const providerRate = uniqueProviderPortRate({
    ...(procNode.data as ProcessNodeData),
    generatorTune: normalized,
  }, {
    materialId: POWER_STATION_TOOLS_MATERIAL_ID,
    direction: 'input',
    portKeyIncludes: 'generator-tune',
  });
  if (providerRate == null) throw new Error('调校维护端口缺少统一 Provider 系数');
  const scope = componentOf(nodes, edges, procNodeId);
  let keepEdge = chipEdges[0];
  if (!keepEdge) {
    const [nextNodes, materialNodeId] = ensurePortMaterialNode(
      newNodes,
      newEdges,
      procNodeId,
      POWER_STATION_TOOLS_MATERIAL_ID,
      'in',
      { x: procNode.position.x - 320, y: procNode.position.y + 165 },
      scope,
    );
    newNodes = nextNodes;
    keepEdge = flowEdge(materialNodeId, procNodeId, providerRate, true, POWER_STATION_TOOLS_MATERIAL_ID);
    newEdges = [...newEdges, keepEdge];
  }

  const duplicateIds = new Set(chipEdges.slice(1).map((edge) => edge.id));
  const duplicateMaterialIds = new Set(chipEdges.slice(1).map((edge) => edge.source));
  newEdges = newEdges
    .filter((edge) => !duplicateIds.has(edge.id))
    .map((edge) => edge.id === keepEdge!.id
      ? {
          ...edge,
          data: {
            ...(edge.data as object),
            rate: providerRate,
            continuous: true,
            pending: undefined,
            label: perCycleLabel(providerRate, POWER_STATION_TOOLS_MATERIAL_ID),
            generatorTuneMaintenance: true,
          },
        }
      : edge);
  newNodes = newNodes.filter((node) => (
    !duplicateMaterialIds.has(node.id)
    || newEdges.some((edge) => edge.source === node.id || edge.target === node.id)
    || (node.data.kind === 'material' && keepMaterialNodeAfterPortChange(node.data))
  ));
  return {
    nodes: newNodes,
    edges: [...bindCalculationEvidenceRefs(newNodes, newEdges, procNodeId)],
  };
}

function desiredPlantPorts(proc: Process, config: PlantConfig): Map<string, { materialId: string; rate: number; dir: 'in' | 'out'; edgeData?: Record<string, unknown> }> {
  const ports = plantPorts(proc.entityId, config);
  const desired = new Map<string, { materialId: string; rate: number; dir: 'in' | 'out'; edgeData?: Record<string, unknown> }>();
  for (const p of ports.inputs) {
    desired.set(`${p.materialId}|in`, {
      materialId: p.materialId,
      rate: p.rate,
      dir: 'in',
      edgeData: thermalPortEdgeData(p.materialId, 'in'),
    });
  }
  for (const p of ports.outputs) desired.set(`${p.materialId}|out`, { materialId: p.materialId, rate: p.rate, dir: 'out', edgeData: thermalPortEdgeData(p.materialId, 'out') });
  return desired;
}

function desiredSapTreePorts(config: SapTreeConfig): Map<string, { materialId: string; rate: number; dir: 'in' | 'out' }> {
  const ports = sapTreePorts(config);
  const desired = new Map<string, { materialId: string; rate: number; dir: 'in' | 'out' }>();
  for (const p of ports.inputs) desired.set(`${p.materialId}|in`, { materialId: p.materialId, rate: p.rate, dir: 'in' });
  for (const p of ports.outputs) desired.set(`${p.materialId}|out`, { materialId: p.materialId, rate: p.rate, dir: 'out' });
  return desired;
}

function desiredRadboltGeneratorPorts(config: RadboltGeneratorConfig): Map<string, { materialId: string; rate: number; dir: 'in' | 'out' }> {
  const ports = radboltGeneratorPorts(config);
  const desired = new Map<string, { materialId: string; rate: number; dir: 'in' | 'out' }>();
  for (const p of ports.inputs) desired.set(`${p.materialId}|in`, { materialId: p.materialId, rate: p.rate, dir: 'in' });
  for (const p of ports.outputs) desired.set(`${p.materialId}|out`, { materialId: p.materialId, rate: p.rate, dir: 'out' });
  return desired;
}

function desiredAlgaeHabitatPorts(config: AlgaeHabitatConfig): Map<string, { materialId: string; rate: number; dir: 'in' | 'out' }> {
  const ports = algaeHabitatPorts(config);
  const desired = new Map<string, { materialId: string; rate: number; dir: 'in' | 'out' }>();
  for (const p of ports.inputs) desired.set(`${p.materialId}|in`, { materialId: p.materialId, rate: p.rate, dir: 'in' });
  for (const p of ports.outputs) desired.set(`${p.materialId}|out`, { materialId: p.materialId, rate: p.rate, dir: 'out' });
  return desired;
}

function desiredIceMachinePorts(
  config: IceMachineNodeConfig,
): Map<string, { materialId: string; rate: number; dir: 'in' | 'out'; edgeData?: Record<string, unknown> }> {
  const ports = iceMachineNodePorts(config);
  const desired = new Map<string, { materialId: string; rate: number; dir: 'in' | 'out'; edgeData?: Record<string, unknown> }>();
  for (const port of ports.inputs) desired.set(`${port.materialId}|in`, {
    materialId: port.materialId,
    rate: port.rate,
    dir: 'in',
    edgeData: port.materialId === 'Water'
      ? { temperatureC: ports.meta.config.inputTemperatureC, thermalSide: '制冰机入口水' }
      : port.materialId === 'Heat'
        ? { thermalSide: '制冰机净删除热量' }
        : undefined,
  });
  for (const port of ports.outputs) desired.set(`${port.materialId}|out`, {
    materialId: port.materialId,
    rate: port.rate,
    dir: 'out',
    edgeData: {
      temperatureC: ICE_MACHINE_TARGET_TEMPERATURE_C,
      fixedProducerTemperature: true,
      thermalSide: '制冰机低温产物',
    },
  });
  return desired;
}

function desiredManualWorkPorts(
  data: ProcessNodeData,
  config: ManualWorkConfig,
): Map<string, DesiredPort> {
  const desired = new Map<string, DesiredPort>();
  const outputTemperatures = new Map<string, number | null>();
  const add = (port: ProcPort, dir: 'in' | 'out', continuous: boolean) => {
    const key = `${itemMaterialIdentityKey(port.materialId, port.itemMaterial)}|${dir}`;
    if (dir === 'out') {
      const value = Number.isFinite(port.temperatureC) ? Number(port.temperatureC) : null;
      if (!outputTemperatures.has(key)) outputTemperatures.set(key, value);
      else {
        const currentTemperature = outputTemperatures.get(key);
        if (currentTemperature == null || value == null || Math.abs(currentTemperature - value) > 0.05) {
          outputTemperatures.set(key, null);
        }
      }
    }
    const current = desired.get(key);
    // 多配方节点的一条画布边代表各配方的求解聚合，不存在单一“单位边速率”。
    // 保存最大候选值只供未求解时的预览；真实总流量始终由 store-bridge 的逐配方系数给出。
    if (!current || port.rate > current.rate) {
      desired.set(key, {
        materialId: port.materialId,
        rate: port.rate,
        dir,
        itemMaterial: port.itemMaterial,
        edgeData: recipePortEdgeData(port, continuous, dir),
      });
    }
  };
  for (const recipeId of recipeOrderOf(data)) {
    const recipe = processById.get(recipeId);
    if (!recipe) continue;
    const ports = effectiveManualRecipePorts(recipe, config);
    for (const port of ports.inputs) {
      if (data.heatMode === 'ignore' && port.materialId === 'Heat') continue;
      add(port, 'in', recipe.continuous);
    }
    for (const port of ports.outputs) add(port, 'out', recipe.continuous);
  }
  for (const [key, temperatureC] of outputTemperatures) {
    if (temperatureC != null) continue;
    const current = desired.get(key);
    if (!current?.edgeData) continue;
    const { temperatureC: _temperatureC, fixedProducerTemperature: _fixed, ...edgeData } = current.edgeData;
    desired.set(key, { ...current, edgeData });
  }
  return desired;
}

function desiredSingleRecipePorts(
  proc: Process,
  data: ProcessNodeData,
): Map<string, DesiredPort> {
  const ports = effectiveManualRecipePorts(proc, data.manualWork);
  const desired = new Map<string, DesiredPort>();
  for (const input of ports.inputs) desired.set(`${itemMaterialIdentityKey(input.materialId, input.itemMaterial)}|in`, {
    materialId: input.materialId,
    rate: input.rate,
    dir: 'in',
    itemMaterial: input.itemMaterial,
    edgeData: recipePortEdgeData(input, proc.continuous, 'in'),
  });
  for (const output of ports.outputs) desired.set(`${itemMaterialIdentityKey(output.materialId, output.itemMaterial)}|out`, {
    materialId: output.materialId,
    rate: output.rate,
    dir: 'out',
    itemMaterial: output.itemMaterial,
    edgeData: recipePortEdgeData(output, proc.continuous, 'out'),
  });
  return desired;
}

/**
 * 人工配方端口是节点配置的派生数据。每次求解前幂等对账，
 * 保证根图与折叠子图始终使用当前模型算出的端口。
 */
function syncManualWorkRecipePorts(nodes: AppNode[], edges: Edge[]): GraphBundle {
  let nextNodes = nodes;
  let nextEdges = edges;
  const processIds: string[] = [];
  const collectProcessIds = (items: AppNode[]) => {
    for (const node of items) {
      if (node.data.kind === 'process') {
        const process = processById.get((node.data as ProcessNodeData).processId);
        if (process && (manualWorkProfileOf(process.entityId) || process.id === OXYLITE_REFINERY_RECIPE_ID || (node.data.manualWork != null && automaticBatchSupportOf(process)))) processIds.push(node.id);
      }
      const subgraph = foldSubgraphOf(node);
      if (subgraph) collectProcessIds(subgraph.nodes as AppNode[]);
    }
  };
  collectProcessIds(nextNodes);
  for (const processId of processIds) {
    const updated = updateGraphContainingNode(nextNodes, nextEdges, processId, ({ nodes, edges }) => {
      const processNode = nodes.find((node) => node.id === processId);
      if (!processNode || processNode.data.kind !== 'process') return { nodes, edges };
      const data = processNode.data as ProcessNodeData;
      const identity = processById.get(data.processId);
      if (!identity || (!manualWorkProfileOf(identity.entityId) && identity.id !== OXYLITE_REFINERY_RECIPE_ID && !automaticBatchSupportOf(identity))) return { nodes, edges };
      const normalized = normalizeManualWorkConfig(identity.entityId, data.manualWork);
      const persisted = automaticBatchSupportOf(identity)
        ? (normalized.fabricatorSupport ? { fabricatorSupport: true } : undefined)
        : normalized;
      const normalizedRecipeIds = uniqueStrings(recipeIdsOf(data));
      const recipeIdsChanged = normalizedRecipeIds.length !== recipeIdsOf(data).length;
      const normalizedData: ProcessNodeData = recipeIdsChanged
        ? {
          ...data,
          recipeIds: normalizedRecipeIds,
          recipeOrder: compactRecipeOrder(recipeOrderOf(data).filter((id) => normalizedRecipeIds.includes(id))),
        }
        : data;
      return reconcilePorts(
        nodes,
        edges,
        processNode,
        desiredManualWorkPorts(normalizedData, normalized),
        {
          ...(data.manualWork ? { manualWork: persisted } : {}),
          ...(recipeIdsChanged ? {
            recipeIds: normalizedData.recipeIds,
            recipeOrder: normalizedData.recipeOrder,
          } : {}),
        },
      );
    }, true);
    if (!updated.updated) continue;
    nextNodes = updated.graph.nodes;
    nextEdges = updated.graph.edges;
  }
  return { nodes: nextNodes, edges: nextEdges };
}

function desiredLiquidTepidizerPorts(config: LiquidTepidizerNodeConfig): Map<string, { materialId: string; rate: number; dir: 'in' | 'out'; edgeData?: Record<string, unknown> }> {
  const ports = liquidTepidizerNodePorts(config);
  const desired = new Map<string, { materialId: string; rate: number; dir: 'in' | 'out'; edgeData?: Record<string, unknown> }>();
  for (const p of ports.inputs) desired.set(`${p.materialId}|in`, { materialId: p.materialId, rate: p.rate, dir: 'in' });
  for (const p of ports.outputs) desired.set(`${p.materialId}|out`, {
    materialId: p.materialId,
    rate: p.rate,
    dir: 'out',
    edgeData: p.materialId === 'Heat' ? { thermalSide: '液体加热器产热' } : undefined,
  });
  return desired;
}

function desiredResearchReactorPorts(
  config: ResearchReactorNodeConfig,
): Map<string, { materialId: string; rate: number; dir: 'in' | 'out'; edgeData?: Record<string, unknown> }> {
  const ports = researchReactorNodePorts(config);
  const desired = new Map<string, { materialId: string; rate: number; dir: 'in' | 'out'; edgeData?: Record<string, unknown> }>();
  for (const p of ports.inputs) desired.set(`${p.materialId}|in`, {
    materialId: p.materialId,
    rate: p.rate,
    dir: 'in',
    edgeData: p.materialId === 'Water'
      ? { temperatureC: ports.meta.config.coolantInputTempC, thermalSide: '反应堆入口冷却水' }
      : undefined,
  });
  for (const p of ports.outputs) desired.set(`${p.materialId}|out`, {
    materialId: p.materialId,
    rate: p.rate,
    dir: 'out',
    edgeData: p.materialId === 'Steam'
      ? {
        temperatureC: ports.meta.coolantOutputTempC,
        fixedProducerTemperature: true,
        thermalSide: '反应堆排放蒸汽',
      }
      : p.materialId === 'Heat'
        ? { thermalSide: '反应堆直接反应热' }
        : undefined,
  });
  return desired;
}

function desiredGeothermalHeatPumpPorts(
  config: GeothermalHeatPumpNodeConfig,
): Map<string, { materialId: string; rate: number; dir: 'in' | 'out'; edgeData?: Record<string, unknown> }> {
  const model = geothermalHeatPumpNodePorts(config);
  const desired = new Map<string, { materialId: string; rate: number; dir: 'in' | 'out'; edgeData?: Record<string, unknown> }>();
  for (const port of model.inputs) desired.set(`${port.materialId}|in`, {
    materialId: port.materialId,
    rate: port.rate,
    dir: 'in',
    edgeData: {
      temperatureC: port.temperatureC,
      thermalSide: '地热热泵入口液体',
    },
  });
  for (const port of model.outputs) desired.set(`${port.materialId}|out`, {
    materialId: port.materialId,
    rate: port.rate,
    dir: 'out',
    edgeData: {
      temperatureC: port.temperatureC,
      fixedProducerTemperature: true,
      thermalSide: '地热排气口喷出物',
    },
  });
  return desired;
}

const fixedCountOf = (n: AppNode | undefined): number | undefined => {
  if (!n || n.data.kind !== 'process') return undefined;
  const pd = n.data as ProcessNodeData;
  return pd.pinned && pd.count != null && pd.count > 0 ? pd.count : undefined;
};

function materialIdOfNode(nodes: AppNode[], id: string): string | undefined {
  const n = nodes.find((nn) => nn.id === id);
  return n?.data.kind === 'material' ? (n.data as MaterialNodeData).materialId : undefined;
}

function shouldSyncStaticRecipePorts(proc: Process | undefined): proc is Process {
  if (!proc || proc.kind !== 'building') return false;
  if (isRobotEnergyProcess(proc.id)) return false;
  if (isTemperatureChangeProcessId(proc.id)) return false;
  if (proc.entityId === STEAM_TURBINE.id || proc.entityId === RESEARCH_REACTOR_ID || proc.entityId === GEOTHERMAL_HEAT_PUMP_ID || proc.entityId === 'LiquidHeater' || isThermalConditionerEntityId(proc.entityId) || proc.entityId === RADBOLT_GENERATOR_ID || proc.entityId === MANUAL_GENERATOR_ID || proc.entityId === ALGAE_HABITAT_ID || proc.entityId === POWER_CONTROL_STATION_ENTITY_ID || proc.entityId === FARM_STATION_ENTITY_ID || proc.entityId === SAP_TREE_ID) return false;
  return true;
}

function syncSingleRecipeEdgeRates(nodes: AppNode[], edges: Edge[]): GraphBundle {
  const nestedNodes = nodes.map((node): AppNode => {
    if (node.data.kind !== 'group') return node;
    const subgraph = foldSubgraphOf(node);
    if (!subgraph) return node;
    const synced = syncSingleRecipeEdgeRates(subgraph.nodes as AppNode[], subgraph.edges);
    return {
      ...node,
      data: {
        ...(node.data as FoldNodeData),
        subgraph: { ...subgraph, nodes: synced.nodes, edges: synced.edges },
      } as FoldNodeData,
    } as AppNode;
  });
  nodes = nestedNodes;
  const processNodes = new Map(nodes.filter((n) => n.data.kind === 'process').map((n) => [n.id, n]));
  const nextEdges = edges.map((edge) => {
    const ed = edge.data as Record<string, unknown> | undefined;
    if (ed?.boundary || ed?.driver || ed?.food || ed?.pending || ed?.thermalPending) return edge;
    let procNodeId: string | undefined;
    let matNodeId: string | undefined;
    let dir: 'in' | 'out' | undefined;
    if (processNodes.has(edge.target)) {
      procNodeId = edge.target;
      matNodeId = edge.source;
      dir = 'in';
    } else if (processNodes.has(edge.source)) {
      procNodeId = edge.source;
      matNodeId = edge.target;
      dir = 'out';
    }
    if (!procNodeId || !matNodeId || !dir) return edge;
    const procNode = processNodes.get(procNodeId);
    if (!procNode || procNode.data.kind !== 'process') return edge;
    const pd = procNode.data as ProcessNodeData;
    const base = processById.get(pd.processId);
    const materialId = materialIdOfNode(nodes, matNodeId);
    if (((base?.kind === 'plant' && pd.plant) || base?.entityId === ICE_MACHINE_ID || base?.entityId === DATA_MINER_ID || isRobotEnergyProcess(pd.processId)) && materialId) {
      // Dynamic processes use current native coefficients in the solver bridge.
      // Refresh only an unambiguous existing port, so old saved rate snapshots
      // cannot produce a different balance or explanation after a model update.
      const rate = uniqueProviderPortRate(pd, {
        materialId,
        direction: dir === 'in' ? 'input' : 'output',
      });
      if (rate == null || !Number.isFinite(rate)
        || (ed?.rate === rate && ed?.continuous === true)) return edge;
      return { ...edge, data: { ...(edge.data as object), rate, continuous: true } };
    }
    const activeRecipeIds = recipeIdsOf(pd);
    if (activeRecipeIds.length !== 1) return edge;
    const recipe = processById.get(activeRecipeIds[0]);
    if (!shouldSyncStaticRecipePorts(recipe) || recipe.entityId !== base?.entityId) return edge;
    const effective = duplicantFacilityByProcessId.has(recipe.id)
      ? duplicantFacilityPorts(recipe.id, pd.duplicantFacility)
      : effectiveManualRecipePorts(recipe, pd.manualWork);
    const port = (dir === 'in' ? effective.inputs : effective.outputs).find((p) => p.materialId === materialId);
    if (!port) return edge;
    const nextData = recipePortEdgeData(port, recipe.continuous, dir);
    const sameRate = (ed?.rate as number | undefined) === nextData.rate && ed?.continuous === nextData.continuous;
    const sameThermal = materialId !== 'Heat' || ed?.thermalSide === nextData.thermalSide;
    if (sameRate && sameThermal) return edge;
    return { ...edge, data: { ...(edge.data as object), ...nextData } };
  });
  return { nodes, edges: nextEdges };
}

function materialTemperatureConfigOfNode(nodes: AppNode[], id: string): MaterialTemperatureConfig | undefined {
  const n = nodes.find((nn) => nn.id === id);
  return n?.data.kind === 'material' ? (n.data as MaterialNodeData).temperature : undefined;
}

function materialConfiguredTemperatureC(nodes: AppNode[], id: string): number | undefined {
  const cfg = materialTemperatureConfigOfNode(nodes, id);
  return (cfg?.mode === 'fixed' || cfg?.mode === 'default') && Number.isFinite(cfg.valueC) ? cfg.valueC : undefined;
}

function materialFixedTemperatureC(nodes: AppNode[], id: string): number | undefined {
  const cfg = materialTemperatureConfigOfNode(nodes, id);
  return cfg?.mode === 'fixed' && Number.isFinite(cfg.valueC) ? cfg.valueC : undefined;
}

function materialDefaultTemperatureC(nodes: AppNode[], id: string): number | undefined {
  const cfg = materialTemperatureConfigOfNode(nodes, id);
  return cfg?.mode === 'default' && Number.isFinite(cfg.valueC) ? cfg.valueC : undefined;
}

function producerEdgeTemperatureInfoC(
  nodes: AppNode[],
  edges: Edge[],
  materialNodeId: string,
  ignoreProcessId?: string,
): { valueC: number; locked: boolean } | undefined {
  const nodeById = new Map(nodes.map((n) => [n.id, n]));
  for (const edge of edges) {
    if (edge.target !== materialNodeId || edge.source === ignoreProcessId) continue;
    const edgeData = edge.data as { temperatureC?: number; fixedProducerTemperature?: boolean } | undefined;
    const temp = edgeData?.temperatureC;
    if (typeof temp !== 'number' || !Number.isFinite(temp)) continue;
    const source = nodeById.get(edge.source);
    if (source?.data.kind !== 'process') continue;
    const proc = processById.get((source.data as ProcessNodeData).processId);
    if (isTemperatureChangeProcessId(proc?.id) || proc?.kind === 'transition') continue;
    return { valueC: temp, locked: proc?.kind === 'geyser' || edgeData?.fixedProducerTemperature === true };
  }
  return undefined;
}

function producerEdgeTemperatureC(nodes: AppNode[], edges: Edge[], materialNodeId: string, ignoreProcessId?: string): number | undefined {
  return producerEdgeTemperatureInfoC(nodes, edges, materialNodeId, ignoreProcessId)?.valueC;
}

function fixedProducerEdgeTemperatureC(nodes: AppNode[], edges: Edge[], materialNodeId: string, ignoreProcessId?: string): number | undefined {
  const info = producerEdgeTemperatureInfoC(nodes, edges, materialNodeId, ignoreProcessId);
  return info?.locked ? info.valueC : undefined;
}

function setMaterialDefaultTemperature(
  nodes: AppNode[],
  materialNodeId: string,
  valueC: number,
  defaultSource: MaterialTemperatureConfig['defaultSource'],
  editedAt?: number,
): AppNode[] {
  if (!Number.isFinite(valueC)) return nodes;
  return nodes.map((n) => {
    if (n.id !== materialNodeId || n.data.kind !== 'material') return n;
    const md = n.data as MaterialNodeData;
    if (md.temperature && md.temperature.mode !== 'default' && md.temperature.mode !== 'solve') return n;
    // A phase event creates its product at the source element's trigger
    // temperature.  Some game-data transitions intentionally produce an
    // element outside that product's stable range (it may immediately phase
    // change again), so clamping here would invent a post-transition heating
    // or cooling step and a corresponding Heat port.
    const clamped = defaultSource === 'transition' || defaultSource === 'temperature-change'
      ? valueC
      : clampMaterialTemperatureC(md.materialId, valueC) ?? valueC;
    const cur = md.temperature;
    const nextEditedAt = editedAt ?? md.temperature?.editedAt ?? 0;
    if (cur?.mode === 'solve' && (cur.editedAt ?? 0) > nextEditedAt) return n;
    if (
      cur?.mode === 'default'
      && Math.abs((cur.valueC ?? NaN) - clamped) <= 1e-6
      && cur.defaultSource === defaultSource
      && (cur.editedAt ?? 0) >= nextEditedAt
    ) return n;
    return {
      ...n,
      data: {
        ...n.data,
        temperature: {
          mode: 'default' as const,
          valueC: clamped,
          defaultSource,
          heatSide: md.temperature?.heatSide ?? 'output',
          editedAt: nextEditedAt,
        },
      },
    };
  });
}

function setMaterialSolveTemperature(
  nodes: AppNode[],
  materialNodeId: string,
  heatSide: 'input' | 'output' = 'input',
  editedAt?: number,
  force = false,
): AppNode[] {
  return nodes.map((n) => {
    if (n.id !== materialNodeId || n.data.kind !== 'material') return n;
    const md = n.data as MaterialNodeData;
    // 具名变量是物质节点上的显式用户约束；旧过程配置的强制同步也不能抹掉它。
    if (md.temperature?.mode === 'variable') return n;
    if (!force && (md.temperature?.mode === 'fixed' || md.temperature?.mode === 'ignore')) return n;
    const nextEditedAt = editedAt ?? md.temperature?.editedAt ?? 0;
    if (
      md.temperature?.mode === 'solve'
      && md.temperature.heatSide === heatSide
      && (md.temperature.editedAt ?? 0) >= nextEditedAt
    ) return n;
    return {
      ...n,
      data: {
        ...n.data,
        temperature: {
          mode: 'solve' as const,
          heatSide,
          editedAt: nextEditedAt,
        },
      },
    };
  });
}

type InverseTemperatureSolution = {
  config: Required<TemperatureChangeNodeConfig>;
  /** Signed per-flow enthalpy: positive releases Heat, negative absorbs Heat. */
  heatReleasedKDTUPerSPerGs: number;
};

function syncLockedTemperatureChanges(
  nodes: AppNode[],
  edges: Edge[],
  inverseSolutions: ReadonlyMap<string, InverseTemperatureSolution> = new Map(),
): { nodes: AppNode[]; edges: Edge[] } {
  let nextNodes = nodes;
  let nextEdges = edges;
  const temperatureProcessIds = nodes
    .filter((n) => n.data.kind === 'process'
      && temperatureChangeProcessDirection((n.data as ProcessNodeData).processId) === 'legacy')
    .map((n) => n.id);
  for (const procNodeId of temperatureProcessIds) {
    const procNode = nextNodes.find((n) => n.id === procNodeId);
    if (!procNode || procNode.data.kind !== 'process') continue;
    const inverseSolution = inverseSolutions.get(procNodeId);
    const raw0 = inverseSolution?.config ?? (procNode.data as ProcessNodeData).temperatureChange ?? {};
    const cfg0 = normalizeTemperatureChangeNodeConfig(raw0);
    if (cfg0.heatMode === 'ignore') {
      const cfg: TemperatureChangeNodeConfig = {
        ...raw0,
        materialId: cfg0.materialId,
        heatSide: cfg0.heatSide,
        heatMode: 'ignore',
        fromCMode: 'manual',
        toCMode: 'manual',
      };
      const next = reconcilePorts(nextNodes, nextEdges, procNode, desiredTemperatureChangePorts(cfg), { temperatureChange: cfg });
      nextNodes = next.nodes;
      nextEdges = next.edges;
      continue;
    }
    const inputEdge = nextEdges.find((e) => e.target === procNodeId && materialIdOfNode(nextNodes, e.source) === cfg0.materialId);
    const outputEdges = nextEdges.filter((e) => e.source === procNodeId && materialIdOfNode(nextNodes, e.target) !== 'Heat');
    const lockedFromC = inputEdge ? fixedProducerEdgeTemperatureC(nextNodes, nextEdges, inputEdge.source, procNodeId) : undefined;
    if (inputEdge && lockedFromC == null && cfg0.fromCMode === 'fromHeat') {
      nextNodes = setMaterialSolveTemperature(nextNodes, inputEdge.source, cfg0.heatSide, cfg0.fromTempEditedAt, true);
    } else if (inputEdge && lockedFromC == null && hasTemperatureChangeFromC(raw0)) {
      nextNodes = setMaterialDefaultTemperature(nextNodes, inputEdge.source, cfg0.fromC, 'temperature-change', cfg0.fromTempEditedAt);
    }
    if (cfg0.toCMode === 'fromHeat') {
      for (const outputEdge of outputEdges) nextNodes = setMaterialSolveTemperature(nextNodes, outputEdge.target, cfg0.heatSide, cfg0.toTempEditedAt, true);
    } else if (hasTemperatureChangeToC(raw0)) {
      for (const outputEdge of outputEdges) nextNodes = setMaterialDefaultTemperature(nextNodes, outputEdge.target, cfg0.toC, 'temperature-change', cfg0.toTempEditedAt);
    }
    const inputUserFixedC = inputEdge ? materialFixedTemperatureC(nextNodes, inputEdge.source) : undefined;
    const inputDefaultC = inputEdge ? materialDefaultTemperatureC(nextNodes, inputEdge.source) : undefined;
    const outputFixedC = outputEdges.map((edge) => materialConfiguredTemperatureC(nextNodes, edge.target)).find((value) => value != null);
    const producerFromC = inputEdge ? producerEdgeTemperatureC(nextNodes, nextEdges, inputEdge.source, procNodeId) : undefined;
    const cfg: TemperatureChangeNodeConfig = {
      ...raw0,
      materialId: cfg0.materialId,
      heatSide: cfg0.heatSide,
      heatMode: cfg0.heatMode,
    };
    if (lockedFromC != null) {
      cfg.fromC = lockedFromC;
      cfg.fromCMode = 'manual';
    } else if (cfg0.fromCMode === 'fromHeat') {
      cfg.fromCMode = 'fromHeat';
      if (inverseSolution && Number.isFinite(inverseSolution.config.fromC)) cfg.fromC = inverseSolution.config.fromC;
      else delete cfg.fromC;
    } else if (inputUserFixedC != null) cfg.fromC = inputUserFixedC;
    else if (inputDefaultC != null) cfg.fromC = inputDefaultC;
    else if (producerFromC != null) cfg.fromC = producerFromC;
    else delete cfg.fromC;
    if (cfg0.toCMode === 'fromHeat') {
      cfg.toCMode = 'fromHeat';
      if (inverseSolution && Number.isFinite(inverseSolution.config.toC)) cfg.toC = inverseSolution.config.toC;
      else delete cfg.toC;
    } else if (outputFixedC != null) cfg.toC = outputFixedC;
    else delete cfg.toC;
    const next = reconcilePorts(nextNodes, nextEdges, procNode, desiredTemperatureChangePorts(cfg), { temperatureChange: cfg });
    nextNodes = next.nodes;
    nextEdges = next.edges;
    const normalizedCfg = normalizeTemperatureChangeNodeConfig(cfg);
    const nextInputEdge = nextEdges.find((e) => e.target === procNodeId && materialIdOfNode(nextNodes, e.source) === normalizedCfg.materialId);
    const nextOutputEdges = nextEdges.filter((e) => e.source === procNodeId && materialIdOfNode(nextNodes, e.target) !== 'Heat');
    if (nextInputEdge && lockedFromC == null && normalizedCfg.fromCMode === 'fromHeat') {
      nextNodes = setMaterialSolveTemperature(nextNodes, nextInputEdge.source, normalizedCfg.heatSide, normalizedCfg.fromTempEditedAt, true);
    }
    if (normalizedCfg.toCMode === 'fromHeat') {
      for (const outputEdge of nextOutputEdges) nextNodes = setMaterialSolveTemperature(nextNodes, outputEdge.target, normalizedCfg.heatSide, normalizedCfg.toTempEditedAt, true);
    }
  }
  return { nodes: nextNodes, edges: nextEdges };
}

function desiredTemperatureChangePorts(
  cfg: TemperatureChangeNodeConfig,
  processId: string = TEMPERATURE_CHANGE.processId,
) {
  const ports = temperatureChangeNodePorts(cfg, processId);
  const desired = new Map<string, { materialId: string; rate: number; dir: 'in' | 'out'; edgeData?: Record<string, unknown>; split?: boolean }>();
  for (const p of ports.inputs) desired.set(`${p.materialId}|in`, {
    materialId: p.materialId,
    rate: p.rate,
    dir: 'in',
    split: true,
    edgeData: p.materialId === 'Heat' ? { thermalSide: '吸热', ...(p.pending ? { thermalPending: true, label: runtimeT('calculation', 'edge.pending', '待求') } : { thermalPending: undefined }) } : undefined,
  });
  for (const p of ports.outputs) desired.set(`${p.materialId}|out`, {
    materialId: p.materialId,
    rate: p.rate,
    dir: 'out',
    split: true,
    edgeData: p.materialId === 'Heat' ? { thermalSide: '放热', ...(p.pending ? { thermalPending: true, label: runtimeT('calculation', 'edge.pending', '待求') } : { thermalPending: undefined }) } : undefined,
  });
  return desired;
}

function desiredTransitionPorts(proc: Process, cfg: TransitionNodeConfig) {
  const ports = transitionNodePorts(proc, cfg);
  const desired = new Map<string, DesiredPort>();
  for (const p of ports.inputs) desired.set(`${itemMaterialIdentityKey(p.materialId, p.itemMaterial)}|in`, {
    materialId: p.materialId,
    rate: p.rate,
    dir: 'in',
    itemMaterial: p.itemMaterial,
    split: true,
    edgeData: p.materialId === 'Heat' ? { thermalSide: '吸热', ...(p.pending ? { thermalPending: true, label: runtimeT('calculation', 'edge.pending', '待求') } : { thermalPending: undefined }) } : undefined,
  });
  for (const p of ports.outputs) desired.set(`${p.materialId}|out`, {
    materialId: p.materialId,
    rate: p.rate,
    dir: 'out',
    split: true,
    edgeData: p.materialId === 'Heat' ? { thermalSide: '放热', ...(p.pending ? { thermalPending: true, label: runtimeT('calculation', 'edge.pending', '待求') } : { thermalPending: undefined }) } : undefined,
  });
  return desired;
}

function syncLockedTransitions(nodes: AppNode[], edges: Edge[]): { nodes: AppNode[]; edges: Edge[] } {
  let nextNodes = nodes;
  let nextEdges = edges;
  const transitionProcessIds = nodes
    .filter((n) => {
      if (n.data.kind !== 'process') return false;
      const proc = processById.get((n.data as ProcessNodeData).processId);
      return proc?.kind === 'transition';
    })
    .map((n) => n.id);
  for (const procNodeId of transitionProcessIds) {
    const procNode = nextNodes.find((n) => n.id === procNodeId);
    if (!procNode || procNode.data.kind !== 'process') continue;
    const pd = procNode.data as ProcessNodeData;
    const proc = processById.get(pd.processId);
    if (!proc) continue;
    const inputMaterialId = proc.inputs[0]?.materialId;
    const raw0 = pd.transition ?? {};
    const inputEdge = inputMaterialId
      ? nextEdges.find((e) => e.target === procNodeId && materialIdOfNode(nextNodes, e.source) === inputMaterialId)
      : undefined;
    const rawCfg0 = normalizeTransitionNodeConfig(proc.id, raw0);
    if (rawCfg0.heatMode === 'ignore') {
      const cfg: TransitionNodeConfig = {
        ...raw0,
        heatMode: 'ignore',
        fromCMode: 'manual',
        phaseCMode: 'manual',
      };
      const next = reconcilePorts(nextNodes, nextEdges, procNode, desiredTransitionPorts(proc, cfg), { transition: cfg });
      nextNodes = next.nodes;
      nextEdges = next.edges;
      continue;
    }
    const lockedFromC = inputEdge ? fixedProducerEdgeTemperatureC(nextNodes, nextEdges, inputEdge.source, procNodeId) : undefined;
    if (inputEdge && lockedFromC == null && rawCfg0.fromCMode === 'fromHeat') {
      nextNodes = setMaterialSolveTemperature(nextNodes, inputEdge.source, 'input', rawCfg0.fromTempEditedAt);
    } else if (inputEdge && lockedFromC == null && hasTransitionFromC(raw0)) {
      const rawCfg = normalizeTransitionNodeConfig(proc.id, raw0);
      nextNodes = setMaterialDefaultTemperature(nextNodes, inputEdge.source, rawCfg.fromC, 'transition', rawCfg.fromTempEditedAt);
    }
    const producerFromC = inputEdge ? producerEdgeTemperatureC(nextNodes, nextEdges, inputEdge.source, procNodeId) : undefined;
    const inputUserFixedC = inputEdge ? materialFixedTemperatureC(nextNodes, inputEdge.source) : undefined;
    const inputDefaultC = inputEdge ? materialDefaultTemperatureC(nextNodes, inputEdge.source) : undefined;
    const cfg: TransitionNodeConfig = { ...raw0 };
    cfg.heatMode = rawCfg0.heatMode;
    cfg.fromCMode = rawCfg0.fromCMode;
    cfg.phaseCMode = rawCfg0.phaseCMode;
    if (lockedFromC != null) {
      cfg.fromC = lockedFromC;
      cfg.fromCMode = 'manual';
    } else if (rawCfg0.fromCMode === 'fromHeat') {
      cfg.fromCMode = 'fromHeat';
    } else if (hasTransitionFromC(raw0)) cfg.fromC = rawCfg0.fromC;
    else if (inputUserFixedC != null) cfg.fromC = inputUserFixedC;
    else if (inputDefaultC != null) cfg.fromC = inputDefaultC;
    else if (producerFromC != null) cfg.fromC = producerFromC;
    else delete cfg.fromC;
    const next = reconcilePorts(nextNodes, nextEdges, procNode, desiredTransitionPorts(proc, cfg), { transition: cfg });
    nextNodes = next.nodes;
    nextEdges = next.edges;
    const normalizedCfg = normalizeTransitionNodeConfig(proc.id, cfg);
    if (normalizedCfg.phaseCMode === 'fromHeat') {
      for (const edge of nextEdges) {
        if (edge.source !== procNodeId) continue;
        const mid = materialIdOfNode(nextNodes, edge.target);
        if (!mid || mid === 'Heat') continue;
        nextNodes = setMaterialSolveTemperature(nextNodes, edge.target, 'input', normalizedCfg.phaseTempEditedAt);
      }
    } else if (hasEffectiveTransitionPhaseC(proc.id, cfg)) {
      for (const edge of nextEdges) {
        if (edge.source !== procNodeId) continue;
        const mid = materialIdOfNode(nextNodes, edge.target);
        if (!mid || mid === 'Heat') continue;
        nextNodes = setMaterialDefaultTemperature(nextNodes, edge.target, normalizedCfg.phaseC, 'transition', normalizedCfg.phaseTempEditedAt);
      }
    }
  }
  return { nodes: nextNodes, edges: nextEdges };
}

function desiredSteamTurbinePorts(cfg: Required<SteamTurbineNodeConfig>) {
  const ports = steamTurbineNodePorts(cfg);
  const desired = new Map<string, { materialId: string; rate: number; dir: 'in' | 'out'; edgeData?: Record<string, unknown> }>();
  for (const p of ports.inputs) desired.set(`${p.materialId}|in`, {
    materialId: p.materialId,
    rate: p.rate,
    dir: 'in',
    edgeData: p.materialId === 'Steam' ? { temperatureC: cfg.steamTempC } : undefined,
  });
  for (const p of ports.outputs) desired.set(`${p.materialId}|out`, {
    materialId: p.materialId,
    rate: p.rate,
    dir: 'out',
    edgeData: p.materialId === 'Water'
      ? { temperatureC: STEAM_TURBINE.outputWaterTempC }
      : p.materialId === 'Heat'
        ? { thermalSide: '涡轮废热' }
        : undefined,
  });
  return desired;
}

function syncSharedMaterialTemperatures(nodes: AppNode[], edges: Edge[]): { nodes: AppNode[]; edges: Edge[] } {
  let nextNodes = nodes;
  let nextEdges = edges;
  const materialNodes = nextNodes.filter((n) => n.data.kind === 'material');
  type TemperatureAnchor = {
    kind: 'fixedProducer' | 'materialConfig' | 'steamTurbineIn' | 'temperatureChangeIn' | 'temperatureChangeOut' | 'transitionIn' | 'transitionOut';
    nodeId: string;
    tempC: number;
    editedAt: number;
    locked?: boolean;
  };

  for (const matNode of materialNodes) {
    const materialId = (matNode.data as MaterialNodeData).materialId;
    const ownTemp = (matNode.data as MaterialNodeData).temperature;
    const anchors: TemperatureAnchor[] = [];
    if ((ownTemp?.mode === 'fixed' || ownTemp?.mode === 'default') && Number.isFinite(ownTemp.valueC)) {
      anchors.push({ kind: 'materialConfig', nodeId: matNode.id, tempC: ownTemp.valueC!, editedAt: ownTemp.editedAt ?? 0 });
    }
    const fixedProducerTempC = fixedProducerEdgeTemperatureC(nextNodes, nextEdges, matNode.id);
    if (fixedProducerTempC != null) {
      anchors.push({ kind: 'fixedProducer', nodeId: matNode.id, tempC: fixedProducerTempC, editedAt: 0, locked: true });
    }
    const nodeById = new Map(nextNodes.map((n) => [n.id, n]));

    for (const edge of nextEdges) {
      if (edge.source === matNode.id) {
        const targetNode = nodeById.get(edge.target);
        if (targetNode?.data.kind === 'process') {
          const pd = targetNode.data as ProcessNodeData;
          const proc = processById.get(pd.processId);
          if (materialId === STEAM_TURBINE.steamMaterialId && proc?.entityId === STEAM_TURBINE.id) {
            const cfg = normalizeSteamTurbineNodeConfig(pd.steamTurbine);
            anchors.push({ kind: 'steamTurbineIn', nodeId: targetNode.id, tempC: cfg.steamTempC, editedAt: cfg.steamTempEditedAt });
          }
          if (temperatureChangeProcessDirection(proc?.id) === 'legacy') {
            const cfg = normalizeTemperatureChangeNodeConfig(pd.temperatureChange);
            if (cfg.heatMode !== 'ignore' && materialId === cfg.materialId && cfg.fromCMode !== 'fromHeat' && hasTemperatureChangeFromC(pd.temperatureChange)) {
              anchors.push({ kind: 'temperatureChangeIn', nodeId: targetNode.id, tempC: cfg.fromC, editedAt: cfg.fromTempEditedAt });
            }
          }
          if (proc?.kind === 'transition') {
            const inputMaterialId = proc.inputs[0]?.materialId;
            const cfg = normalizeTransitionNodeConfig(proc.id, pd.transition);
            if (cfg.heatMode !== 'ignore' && materialId === inputMaterialId && cfg.fromCMode !== 'fromHeat' && hasTransitionFromC(pd.transition)) {
              anchors.push({ kind: 'transitionIn', nodeId: targetNode.id, tempC: cfg.fromC, editedAt: cfg.fromTempEditedAt });
            }
          }
        }
      }
      if (edge.target === matNode.id) {
        const sourceNode = nodeById.get(edge.source);
        if (sourceNode?.data.kind === 'process') {
          const pd = sourceNode.data as ProcessNodeData;
          const proc = processById.get(pd.processId);
          if (temperatureChangeProcessDirection(proc?.id) === 'legacy') {
            const cfg = normalizeTemperatureChangeNodeConfig(pd.temperatureChange);
            const outputMaterialIds = temperatureChangeNodePorts(pd.temperatureChange, pd.processId).outputs
              .filter((port) => port.materialId !== 'Heat')
              .map((port) => port.materialId);
            if (cfg.heatMode !== 'ignore' && outputMaterialIds.includes(materialId) && cfg.toCMode !== 'fromHeat' && hasTemperatureChangeToC(pd.temperatureChange)) {
              anchors.push({ kind: 'temperatureChangeOut', nodeId: sourceNode.id, tempC: cfg.toC, editedAt: cfg.toTempEditedAt });
            }
          }
          if (proc?.kind === 'transition') {
            const cfg = normalizeTransitionNodeConfig(proc.id, pd.transition);
            if (cfg.heatMode !== 'ignore' && materialId !== 'Heat' && cfg.phaseCMode !== 'fromHeat' && hasEffectiveTransitionPhaseC(proc.id, pd.transition)) {
              anchors.push({ kind: 'transitionOut', nodeId: sourceNode.id, tempC: cfg.phaseC, editedAt: cfg.phaseTempEditedAt });
            }
          }
        }
      }
    }

    if (anchors.length < 2) continue;
    const winner = anchors.reduce((best, cur) => (
      cur.locked !== best.locked ? cur.locked ? cur : best :
      cur.editedAt > best.editedAt ? cur : best
    ), anchors[0]);
    if (anchors.every((a) => Math.abs(a.tempC - winner.tempC) <= 1e-6)) continue;

    for (const anchor of anchors) {
      if (Math.abs(anchor.tempC - winner.tempC) <= 1e-6) continue;
      if (anchor.kind === 'fixedProducer') continue;
      const writeEditedAt = winner.locked ? anchor.editedAt : winner.editedAt;

      if (anchor.kind === 'materialConfig') {
        nextNodes = nextNodes.map((n) => {
          if (n.id !== anchor.nodeId || n.data.kind !== 'material') return n;
          const md = n.data as MaterialNodeData;
          return {
            ...n,
            data: {
              ...n.data,
              temperature: {
                mode: md.temperature?.mode ?? 'fixed',
                valueC: winner.tempC,
                defaultSource: md.temperature?.mode === 'default' ? md.temperature.defaultSource : undefined,
                heatSide: md.temperature?.heatSide ?? 'output',
                editedAt: writeEditedAt,
              },
            },
          };
        });
        continue;
      }

      const procNode = nextNodes.find((n) => n.id === anchor.nodeId);
      if (!procNode || procNode.data.kind !== 'process') continue;
      const pd = procNode.data as ProcessNodeData;

      if (anchor.kind === 'steamTurbineIn') {
        const cfg = normalizeSteamTurbineNodeConfig({
          ...(pd.steamTurbine ?? {}),
          steamTempC: winner.tempC,
          steamTempEditedAt: writeEditedAt,
        });
        const next = reconcilePorts(nextNodes, nextEdges, procNode, desiredSteamTurbinePorts(cfg), { steamTurbine: cfg });
        const repaired = reattachSteamTurbinePhaseHeatBoundary(next.nodes, next.edges, anchor.nodeId);
        nextNodes = repaired.nodes;
        nextEdges = repaired.edges;
        continue;
      }

      if (anchor.kind === 'temperatureChangeIn' || anchor.kind === 'temperatureChangeOut') {
        const raw = pd.temperatureChange ?? {};
        const cfg = normalizeTemperatureChangeNodeConfig({
          ...raw,
          ...(anchor.kind === 'temperatureChangeIn'
            ? { fromC: winner.tempC, fromCMode: 'manual' as const, fromTempEditedAt: writeEditedAt }
            : { toC: winner.tempC, toCMode: 'manual' as const, toTempEditedAt: writeEditedAt }),
        });
        const next = reconcilePorts(nextNodes, nextEdges, procNode, desiredTemperatureChangePorts(cfg), { temperatureChange: cfg });
        nextNodes = next.nodes;
        nextEdges = next.edges;
        continue;
      }

      if (anchor.kind === 'transitionIn' || anchor.kind === 'transitionOut') {
        const proc = processById.get(pd.processId);
        if (!proc || proc.kind !== 'transition') continue;
        const cfg = normalizeTransitionNodeConfig(proc.id, {
          ...(pd.transition ?? {}),
          ...(anchor.kind === 'transitionIn'
            ? { fromC: winner.tempC, fromCMode: 'manual' as const, fromTempEditedAt: writeEditedAt }
            : { phaseC: winner.tempC, phaseCMode: 'manual' as const, phaseTempEditedAt: writeEditedAt }),
        });
        const next = reconcilePorts(nextNodes, nextEdges, procNode, desiredTransitionPorts(proc, cfg), { transition: cfg, recipeIds: [proc.id] });
        nextNodes = next.nodes;
        nextEdges = next.edges;
      }
    }
  }

  return { nodes: nextNodes, edges: nextEdges };
}

function reattachSteamTurbinePhaseHeatBoundary(nodes: AppNode[], edges: Edge[], turbineNodeId: string): { nodes: AppNode[]; edges: Edge[] } {
  const steamEdge = edges.find((e) => e.target === turbineNodeId && materialIdOfNode(nodes, e.source) === STEAM_TURBINE.steamMaterialId);
  const steamNodeId = steamEdge?.source;
  if (!steamNodeId) return { nodes, edges };

  const transitionEdge = edges.find((e) => {
    if (e.target !== steamNodeId) return false;
    const source = nodes.find((n) => n.id === e.source);
    if (source?.data.kind !== 'process') return false;
    return processById.get((source.data as ProcessNodeData).processId)?.kind === 'transition';
  });
  const transitionNodeId = transitionEdge?.source;
  if (!transitionNodeId) return { nodes, edges };

  const heatEdge = edges.find((e) => {
    if (e.source !== transitionNodeId && e.target !== transitionNodeId) return false;
    const heatNodeId = e.source === transitionNodeId ? e.target : e.source;
    return materialIdOfNode(nodes, heatNodeId) === 'Heat';
  });
  const heatNodeId = heatEdge ? (heatEdge.source === transitionNodeId ? heatEdge.target : heatEdge.source) : undefined;
  if (!heatEdge || !heatNodeId) return { nodes, edges };
  const currentHeatNode = nodes.find((n) => n.id === heatNodeId);
  if (currentHeatNode?.data.kind === 'material' && keepMaterialNodeAfterPortChange(currentHeatNode.data)) return { nodes, edges };

  const component = componentOf(nodes, edges, turbineNodeId);
  const externalHeat = nodes.find((n) => (
    n.data.kind === 'material' &&
    (n.data as MaterialNodeData).materialId === 'Heat' &&
    !!(n.data as MaterialNodeData).externalPort &&
    component.has(n.id)
  ));
  if (!externalHeat) return { nodes, edges };

  const nextEdges = edges.map((e) => (
    e.id === heatEdge.id
      ? {
        ...e,
        source: e.source === heatNodeId ? externalHeat.id : e.source,
        target: e.target === heatNodeId ? externalHeat.id : e.target,
      }
      : e
  ));
  const nextNodes = currentHeatNode?.data.kind === 'material'
    && !keepMaterialNodeAfterPortChange(currentHeatNode.data)
    && !nextEdges.some((e) => e.source === heatNodeId || e.target === heatNodeId)
    ? nodes.filter((n) => n.id !== heatNodeId)
    : nodes;
  return { nodes: nextNodes, edges: nextEdges };
}

/**
 * 低温停机会移除涡轮全部端口；恢复运行时 reconcilePorts 会先创建新的孤立物质节点。
 * 若涡轮位于内置「水→蒸汽→涡轮」系统中，把这些新端口重新并回原循环，避免恢复后
 * 蒸汽、出水和废热各自悬空。普通独立涡轮没有对应相变/液冷机时保持不变。
 */
function reattachSteamTurbineSystemPorts(nodes: AppNode[], edges: Edge[], turbineNodeId: string): { nodes: AppNode[]; edges: Edge[] } {
  const turbine = nodes.find((node) => node.id === turbineNodeId);
  if (!turbine) return { nodes, edges };
  const materialPort = (processNodeId: string, materialId: string, dir: 'in' | 'out'): string | undefined => {
    const edge = edges.find((candidate) => (
      dir === 'in' ? candidate.target === processNodeId : candidate.source === processNodeId
    ) && materialIdOfNode(nodes, dir === 'in' ? candidate.source : candidate.target) === materialId);
    return edge ? (dir === 'in' ? edge.source : edge.target) : undefined;
  };
  const distanceSq = (node: AppNode) => (
    (node.position.x - turbine.position.x) ** 2 + (node.position.y - turbine.position.y) ** 2
  );
  const phase = nodes
    .filter((node) => node.data.kind === 'process'
      && (node.data as ProcessNodeData).processId === 't:Water>Steam'
      && materialPort(node.id, 'Water', 'in')
      && materialPort(node.id, STEAM_TURBINE.steamMaterialId, 'out'))
    .sort((a, b) => distanceSq(a) - distanceSq(b))[0];
  if (!phase) return { nodes, edges };

  let nextNodes = nodes;
  let nextEdges = edges;
  const mergePort = (keepId: string | undefined, dropId: string | undefined) => {
    if (!keepId || !dropId || keepId === dropId) return;
    const merged = mergeMaterialPair(nextNodes, nextEdges, keepId, dropId);
    nextNodes = merged.nodes;
    nextEdges = merged.edges;
  };
  mergePort(materialPort(phase.id, STEAM_TURBINE.steamMaterialId, 'out'), materialPort(turbineNodeId, STEAM_TURBINE.steamMaterialId, 'in'));
  mergePort(materialPort(phase.id, 'Water', 'in'), materialPort(turbineNodeId, 'Water', 'out'));

  const aquatuner = nextNodes
    .filter((node) => node.data.kind === 'process'
      && processById.get((node.data as ProcessNodeData).processId)?.entityId === 'LiquidConditioner'
      && materialPort(node.id, 'Heat', 'in'))
    .sort((a, b) => distanceSq(a) - distanceSq(b))[0];
  if (aquatuner) mergePort(materialPort(aquatuner.id, 'Heat', 'in'), materialPort(turbineNodeId, 'Heat', 'out'));
  return { nodes: nextNodes, edges: nextEdges };
}

function syncFoldVisualEdges(
  nodes: AppNode[],
  edges: Edge[],
  balanceByNode: ReadonlyMap<string, number> = new Map(),
): { nodes: AppNode[]; edges: Edge[] } {
  // 先同步更深一层，使嵌套折叠在父子图中也使用同一套公开接口规则。
  let nextNodes = nodes.map((node) => {
    const subgraph = foldSubgraphOf(node);
    if (!subgraph) return node;
    const child = syncFoldVisualEdges(subgraph.nodes as AppNode[], subgraph.edges, balanceByNode);
    return {
      ...node,
      data: {
        ...(node.data as FoldNodeData),
        subgraph: { ...subgraph, nodes: child.nodes, edges: child.edges },
      } as FoldNodeData,
    };
  });
  const groups = nextNodes.filter((n) => n.data.kind === 'group');
  if (groups.length === 0) return { nodes: nextNodes, edges };

  const realEdges = edges.filter((e) => !(e.data as { fold?: boolean } | undefined)?.fold);
  const byId = new Map(nextNodes.map((n) => [n.id, n]));
  const promoted = new Map<string, AppNode>();
  const inheritedBoundaryPorts = new Map<string, MaterialExternalPort>();
  const managedBoundaryIds = new Set<string>();
  const visibleBoundaryIds = new Set<string>();
  const foldEdges: Edge[] = [];

  nextNodes = nextNodes.map((group) => {
    const subgraph = foldSubgraphOf(group);
    if (!subgraph) return group;
    const childById = new Map((subgraph.nodes as AppNode[]).map((node) => [node.id, node]));
    // 已有边界继续跟踪；画中画里新显式设置的物质口或系统接口也立即晋升为潜在边界。
    const boundaryIds = new Set(subgraph.boundaryNodeIds);
    for (const child of subgraph.nodes as AppNode[]) {
      if (
        child.data.kind === 'material'
        && (!!(child.data as MaterialNodeData).externalPort || !!(child.data as MaterialNodeData).foldPortDirection)
      ) boundaryIds.add(child.id);
    }

    for (const materialNodeId of boundaryIds) {
      const materialNode = byId.get(materialNodeId) ?? childById.get(materialNodeId);
      if (!materialNode || materialNode.data.kind !== 'material') continue;
      managedBoundaryIds.add(materialNodeId);
      const incident = subgraph.edges.filter((edge) => (
        !(edge.data as { fold?: boolean } | undefined)?.fold
        && (edge.source === materialNodeId || edge.target === materialNodeId)
      ));
      const producedInside = incident.some((edge) => edge.target === materialNodeId);
      const consumedInside = incident.some((edge) => edge.source === materialNodeId);
      // 排除本卡片自己的旧 fold 边，只把本层真实边或其它卡片的 fold 边视为
      // 已建立的外部连接。这样“内部闭合且零流量”的潜在端口仍会收起，而已经
      // 接上外部产热节点并恰好平衡到 0 的 Heat 端口不会在求解后视觉断线。
      const connectedOutside = edges.some((edge) => (
        (edge.source === materialNodeId || edge.target === materialNodeId)
        && edge.source !== group.id
        && edge.target !== group.id
      ));
      const md = materialNode.data as MaterialNodeData;
      const childMaterial = childById.get(materialNodeId);
      const childMaterialData = childMaterial?.data.kind === 'material'
        ? childMaterial.data as MaterialNodeData
        : undefined;
      const groupPortDirection = childMaterialData?.foldPortDirection;
      // 旧存档和曾经的系统连接缺陷可能只在子图副本保留公开口。根物质是
      // 求解器实际读取的身份，因此在同步视觉边时一并补回；用户主动清除端口
      // 会通过 mapNodesDeep 同时清除根与子图，不会被这里重新制造。
      const effectiveExternalPort = md.externalPort ?? childMaterialData?.externalPort;
      if (!md.externalPort && childMaterialData?.externalPort) {
        inheritedBoundaryPorts.set(materialNodeId, childMaterialData.externalPort);
      }
      const displayedValue = effectiveExternalPort?.mode === 'pin'
        ? effectiveExternalPort.value
        : balanceByNode.get(materialNodeId) ?? 0;
      // foldPortDirection 是该卡片自己的结构声明，必须先于共享根节点的
      // 正/负净额。否则一个输入系统接到正 Heat 供给后会被翻成输出边，
      // 进而在原子放置校验中被误判为连接失败。
      const directions = groupPortDirection
        ? { input: groupPortDirection === 'input', output: groupPortDirection === 'output' }
        : visibleMaterialInterfaceDirections(
            effectiveExternalPort,
            displayedValue,
            producedInside,
            consumedInside,
            connectedOutside,
            md.foldPortDirection,
          );

      if (!byId.has(materialNodeId) && !promoted.has(materialNodeId)) {
        const { foldPortDirection: _groupOnlyDirection, ...rootMaterialData } = materialNode.data as MaterialNodeData;
        promoted.set(materialNodeId, {
          ...materialNode,
          selected: false,
          hidden: !(directions.input || directions.output),
          data: rootMaterialData,
        });
      }
      if (directions.input || directions.output) visibleBoundaryIds.add(materialNodeId);
      if (directions.output) {
        foldEdges.push({ id: `fold:${group.id}:${materialNodeId}:out`, source: group.id, target: materialNodeId, type: 'rate', data: { fold: true } });
      }
      if (directions.input) {
        foldEdges.push({ id: `fold:${group.id}:${materialNodeId}:in`, source: materialNodeId, target: group.id, type: 'rate', data: { fold: true } });
      }
    }

    if (group.data.kind !== 'group') return group;
    return {
      ...group,
      data: {
        ...group.data,
        subgraph: { ...subgraph, boundaryNodeIds: [...boundaryIds] },
      } as FoldNodeData,
    };
  });

  const realIncidentIds = new Set(realEdges.flatMap((edge) => [edge.source, edge.target]));
  const withPromoted = [...nextNodes, ...promoted.values()].map((node) => {
    const inheritedPort = inheritedBoundaryPorts.get(node.id);
    const withInheritedPort = inheritedPort && node.data.kind === 'material'
      ? { ...node, data: { ...(node.data as MaterialNodeData), externalPort: inheritedPort } }
      : node;
    if (!managedBoundaryIds.has(node.id) || withInheritedPort.data.kind !== 'material') return withInheritedPort;
    // 无折叠接口时保留稳定边界身份但不渲染；若它还接着本层真实节点，则仍需显示。
    const hidden = !visibleBoundaryIds.has(node.id) && !realIncidentIds.has(node.id);
    return withInheritedPort.hidden === hidden ? withInheritedPort : { ...withInheritedPort, hidden };
  });
  return { nodes: withPromoted, edges: [...realEdges, ...foldEdges] };
}

function flattenFoldSubgraphs(nodes: AppNode[], edges: Edge[]): GraphBundle {
  return compileSystemGraph(systemSourceFromView(nodes, edges)) as GraphBundle;
}

/** Normalize legacy transport fields without copying local configuration to other endpoints. */
function normalizeTransportSettings(nodes: AppNode[]): AppNode[] {
  let changed = false;
  const normalized = nodes.map((node) => {
    if (node.data.kind === 'group') {
      const children = normalizeTransportSettings(node.data.subgraph.nodes as AppNode[]);
      if (children === node.data.subgraph.nodes) return node;
      changed = true;
      return { ...node, data: { ...node.data, subgraph: { ...node.data.subgraph, nodes: children } } };
    }
    if (node.data.kind === 'material') {
      const data = normalizeTransportData(node.data);
      if (data !== node.data) {
        changed = true;
        return { ...node, data };
      }
    }
    return node;
  });
  return changed ? normalized : nodes;
}

function rehydrateFoldSubgraphs(sourceNodes: AppNode[], sourceEdges: Edge[], solvedNodes: AppNode[], solvedEdges: Edge[]): GraphBundle {
  const source = systemSourceFromView(sourceNodes, sourceEdges);
  const solved = applySystemGraphSolution(source, { nodes: solvedNodes, edges: solvedEdges });
  return projectSystemGraph(solved, { nodes: sourceNodes, edges: sourceEdges }) as GraphBundle;
}

function unfoldDirectGroup(nodes: AppNode[], edges: Edge[], groupId: string): {
  graph: GraphBundle;
  unfolded: boolean;
} {
  const group = nodes.find((node) => node.id === groupId && node.data.kind === 'group');
  if (!group || group.data.kind !== 'group') return { graph: { nodes, edges }, unfolded: false };
  const data = group.data as FoldNodeData;
  const boundaryIds = new Set(data.subgraph.boundaryNodeIds);
  const restoreNodes = (data.subgraph.nodes as AppNode[])
    .filter((node) => !boundaryIds.has(node.id))
    .map((node) => withoutAutoPlacement({ ...node, hidden: false, selected: false }));
  const source = unfoldSystemGraph(systemSourceFromView(nodes, edges), groupId);
  return {
    graph: projectSystemGraph(source, {
      nodes: [
        ...nodes.filter((node) => node.id !== groupId).map((node) => (
          boundaryIds.has(node.id) && node.hidden
            ? withoutAutoPlacement({ ...node, hidden: false, selected: false })
            : node
        )),
        ...restoreNodes,
      ],
      edges: [...edges, ...data.subgraph.edges.map((edge) => ({ ...edge, selected: false }))],
    }) as GraphBundle,
    unfolded: true,
  };
}

/** 在精确的父系统路径中更新一层图，避免共享边界 id 导致广播到错误副本。 */
function unfoldGroupAtPath(
  nodes: AppNode[],
  edges: Edge[],
  groupPath: readonly string[],
  groupId: string,
  depth = 0,
): { graph: GraphBundle; unfolded: boolean } {
  if (depth >= groupPath.length) return unfoldDirectGroup(nodes, edges, groupId);
  let unfolded = false;
  const nextNodes = nodes.map((node) => {
    if (node.id !== groupPath[depth] || node.data.kind !== 'group') return node;
    const data = node.data as FoldNodeData;
    const child = unfoldGroupAtPath(
      data.subgraph.nodes as AppNode[],
      data.subgraph.edges,
      groupPath,
      groupId,
      depth + 1,
    );
    if (!child.unfolded) return node;
    unfolded = true;
    return {
      ...node,
      data: {
        ...data,
        subgraph: { ...data.subgraph, nodes: child.graph.nodes, edges: child.graph.edges },
      } as FoldNodeData,
    };
  });
  return { graph: { nodes: unfolded ? nextNodes : nodes, edges }, unfolded };
}

function removeProcessWithOrphanPorts(
  nodes: AppNode[],
  edges: Edge[],
  procId: string,
  preserveMaterialNodeIds: ReadonlySet<string> = new Set(),
): { nodes: AppNode[]; edges: Edge[] } {
  const touched = new Set<string>();
  for (const e of edges) {
    if (e.source === procId) touched.add(e.target);
    if (e.target === procId) touched.add(e.source);
  }
  const newEdges = edges.filter((e) => e.source !== procId && e.target !== procId);
  let newNodes = nodes.filter((n) => n.id !== procId);
  for (const id of touched) {
    const n = newNodes.find((node) => node.id === id);
    if (
      n?.data.kind === 'material'
      && !preserveMaterialNodeIds.has(id)
      && !keepMaterialNodeAfterPortChange(n.data)
      && !newEdges.some((e) => e.source === id || e.target === id)
    ) newNodes = newNodes.filter((node) => node.id !== id);
  }
  return { nodes: newNodes, edges: newEdges };
}

const AUTO_ACTIVATED_PROCESS_IDS = new Set(['b:DecontaminationShower#0', REEF_GENERATOR_PROCESS_ID]);

function normalizeDuplicantConfig(config?: DuplicantConfig): DuplicantConfig {
  const { addonModules: _legacyAddonModules, ...legacyFreeConfig } = (config ?? {}) as DuplicantConfig & {
    addonModules?: unknown;
  };
  const merged = { ...DEFAULT_DUPLICANT_CONFIG, ...legacyFreeConfig };
  const services = minionServicesFromDuplicant(merged);
  const mirrored = mirrorMinionServicesIntoDuplicant(merged, services);
  const showerStored = merged.facilityUses?.shower;
  const showerCalculated = duplicantFacilityCalculatedUsesPerCycle('shower', 'standard');
  return {
    ...mirrored,
    pollutedOxygen: merged.pollutedOxygen === true,
    traitCounts: normalizeDuplicantTraitCounts(merged.traitCounts),
    atmoSuitWearPercent: normalizeAtmoSuitWearPercent(merged.atmoSuitWearPercent),
    atmoSuitDurabilitySetting: normalizeAtmoSuitDurabilitySetting(merged.atmoSuitDurabilitySetting),
    atmoSuitSustainabilityTraining: merged.atmoSuitSustainabilityTraining === true,
    pajamaDreaming: normalizePajamaDreamingConfig(merged.pajamaDreaming),
    garnish: normalizeMinionGarnishConfig(merged.garnish),
    showerMode: merged.showerMode === 'shower' ? 'shower' : 'none',
    facilityUses: {
      ...(mirrored.facilityUses ?? {}),
      shower: {
        mode: showerStored?.mode === 'manual' ? 'manual' : 'calculated',
        usesPerCycle: normalizeDuplicantFacilityUsesPerCycle(showerStored?.usesPerCycle, showerCalculated),
      },
    },
  };
}

function normalizeBionicConfigForStore(config?: BionicConfig): BionicConfig {
  const merged = { ...DEFAULT_BIONIC_CONFIG, ...(config ?? {}) } as BionicConfig;
  return {
    ...merged,
    garnish: normalizeMinionGarnishConfig(merged.garnish),
    services: minionServicesFromBionic(merged),
  };
}

function desiredDuplicantFacilityPorts(
  processId: string,
  config: DuplicantFacilityRuntimeConfig,
): Map<string, { materialId: string; rate: number; dir: 'in' | 'out' }> {
  const ports = duplicantFacilityPorts(processId, config);
  const desired = new Map<string, { materialId: string; rate: number; dir: 'in' | 'out' }>();
  for (const port of ports.inputs) desired.set(`${port.materialId}|in`, { materialId: port.materialId, rate: port.rate, dir: 'in' });
  for (const port of ports.outputs) desired.set(`${port.materialId}|out`, { materialId: port.materialId, rate: port.rate, dir: 'out' });
  return desired;
}

function spaceRacerPortHasOtherConnections(
  material: AppNode,
  port: Edge,
  edges: Edge[],
  boundaryIds: ReadonlySet<string>,
): boolean {
  return material.data.kind === 'material' && (
    boundaryIds.has(material.id) || keepMaterialNodeAfterPortChange(material.data)
    || edges.some((edge) => edge.id !== port.id && (edge.source === material.id || edge.target === material.id))
  );
}

function protectedSpaceRacerOutput(
  nodes: AppNode[], edges: Edge[], processId: string, boundaryIds: ReadonlySet<string>,
  desired: ReadonlyMap<string, DesiredPort>, liquidId: string, protectLiquid: boolean,
): boolean {
  return edges.some((edge) => {
    if (edge.source !== processId) return false;
    const material = nodes.find((node) => node.id === edge.target);
    if (material?.data.kind !== 'material') return false;
    const { materialId } = material.data;
    const affected = materialId === SPACE_RACER_NORMAL_USE_ID || materialId === SPACE_RACER_TURBO.materialId
      || (protectLiquid && materialId === liquidId);
    return affected && !desired.has(`${materialId}|out`) && spaceRacerPortHasOtherConnections(material, edge, edges, boundaryIds);
  });
}

const spaceRacerLinkedNotice = () => runtimeT('interaction', 'store.spaceRacerLinked',
  '请先断开已连接的太空过山车事件或呕吐产物，再更改此设置。');

/** Old turbo facilities consumed the same event as normal ones. Preserve owned
 * nodes, edge IDs and system bindings when converting a saved turbo branch. */
function migrateSpaceRacerUseEvents(nodes: AppNode[], edges: Edge[]): GraphBundle {
  const hasTurbo = (items: AppNode[]): boolean => items.some((node) => (
    (node?.data?.kind === 'process' && node.data.processId === U60_RECREATION.spaceRacer.processId
      && node.data.duplicantFacility?.spaceRacerTurbo === true)
    || (node?.data?.kind === 'group' && hasTurbo(foldSubgraphOf(node)?.nodes as AppNode[] ?? []))
  ));
  if (!hasTurbo(nodes)) return { nodes, edges };
  const source = systemSourceFromView(nodes, edges);
  const flat = compileSystemGraph(source);
  const dataById = new Map(flat.nodes.map((node) => [node.id, node.data]));
  const materialIdOf = (id: string) => {
    const data = dataById.get(id);
    return data?.kind === 'material' ? data.materialId : undefined;
  };
  const turboTargets = new Set(flat.nodes.flatMap(({ id, data }) =>
    data.kind === 'process' && data.processId === U60_RECREATION.spaceRacer.processId
      && data.duplicantFacility?.spaceRacerTurbo === true ? [id] : []));
  const legacyInputs = new Set(flat.edges.filter((edge) =>
    turboTargets.has(edge.target) && materialIdOf(edge.source) === SPACE_RACER_NORMAL_USE_ID)
    .map((edge) => edge.source));
  const hasLegacyIgnoredInput = flat.nodes.some(({ id, data }) => turboTargets.has(id)
    && data.kind === 'process' && data.ignoredPorts?.some((port) =>
      port.direction === 'input' && port.materialId === SPACE_RACER_NORMAL_USE_ID));
  if (legacyInputs.size === 0 && !hasLegacyIgnoredInput) return { nodes, edges };
  bumpIdCounterFrom(nodes, edges);
  const migrations = new Map<string, { turboId: string; share: number }>();
  const outgoing = new Map<string, Edge[]>();
  for (const edge of flat.edges) {
    const list = outgoing.get(edge.source);
    if (list) list.push(edge);
    else outgoing.set(edge.source, [edge]);
  }
  for (const id of legacyInputs) {
    const consumers = outgoing.get(id)!;
    const split = consumers.some((edge) => !turboTargets.has(edge.target));
    const counts = consumers.map((edge) => {
      const target = dataById.get(edge.target);
      return target?.kind === 'process' && target.pinned ? target.count : undefined;
    });
    const useCounts = counts.every((count) => typeof count === 'number' && Number.isFinite(count) && count > 0);
    const weights = consumers.map((edge, index) => ({ turbo: turboTargets.has(edge.target), count: useCounts ? counts[index]! : 1 }));
    const total = weights.reduce((sum, item) => sum + item.count, 0);
    const turboCount = weights.reduce((sum, item) => sum + (item.turbo ? item.count : 0), 0);
    migrations.set(id, { turboId: split ? nextId('n') : id, share: turboCount / total });
  }
  const migrateProcess = (id: string, data: ProcessNodeData): ProcessNodeData => {
    if (turboTargets.has(id)) {
      if (!data.ignoredPorts?.some((port) => port.direction === 'input' && port.materialId === SPACE_RACER_NORMAL_USE_ID)) return data;
      return { ...data, ignoredPorts: data.ignoredPorts.map((port) =>
        port.direction === 'input' && port.materialId === SPACE_RACER_NORMAL_USE_ID
          ? { ...port, materialId: SPACE_RACER_TURBO.materialId, materialNodeId: migrations.get(port.materialNodeId ?? '')?.turboId ?? port.materialNodeId }
          : port) };
    }
    if (data.processId !== 'd:standard' && data.processId !== 'd:bionic') return data;
    const eventEdges = (outgoing.get(id) ?? []).filter((edge) => materialIdOf(edge.target) === SPACE_RACER_NORMAL_USE_ID);
    if (!eventEdges.some((edge) => migrations.has(edge.target))) return data;
    const model = data.processId === 'd:bionic' ? 'bionic' : 'standard';
    const services = model === 'standard' ? minionServicesFromDuplicant(data.duplicant) : minionServicesFromBionic(data.bionic);
    const share = eventEdges.reduce((sum, edge) => sum + (migrations.get(edge.target)?.share ?? 0), 0) / eventEdges.length;
    const keepNormal = eventEdges.some((edge) => (migrations.get(edge.target)?.turboId ?? edge.target) !== edge.target
      || !migrations.has(edge.target));
    const use = duplicantFacilityUseSettingForKind('spaceRacer', services, model);
    const room = { inRecreationRoom: use.inRecreationRoom };
    // Keep the old total. A shared legacy pool did not store a per-mode
    // allocation, so use fixed facility visits when available, else equal shares.
    const setting = (fraction: number) => ({ ...room, mode: 'manual' as const, usesPerCycle: use.usesPerCycle * fraction });
    const next = {
      ...services,
      u60Recreation: { ...services.u60Recreation, spaceRacer: keepNormal, spaceRacerTurbo: true },
      facilityUses: {
        ...services.facilityUses,
        ...(keepNormal ? { spaceRacer: setting(1 - share), spaceRacerTurbo: setting(share) }
          : { spaceRacerTurbo: services.facilityUses?.spaceRacer }),
      },
    };
    return model === 'standard'
      ? { ...data, duplicant: { ...data.duplicant, services: next } }
      : { ...data, bionic: { ...DEFAULT_BIONIC_CONFIG, ...data.bionic, services: next } };
  };
  const visit = (graph: SystemSourceGraph): SystemSourceGraph => ({
    nodes: graph.nodes.flatMap((node): SystemSourceGraph['nodes'] => {
      if (node.data.kind === 'system') {
        const { ports } = node.data.implementation;
        const implementation = visit(node.data.implementation);
        const hasSplitPort = ports.some((port) => {
          const migration = migrations.get(port.materialNodeId);
          return migration && migration.turboId !== port.materialNodeId;
        });
        const internalMaterialIds = new Set(hasSplitPort
          ? compileSystemGraph(implementation).edges.flatMap((edge) => [edge.source, edge.target])
          : []);
        const migratedPorts = ports.flatMap((port) => {
          const migration = migrations.get(port.materialNodeId);
          if (!migration || migration.turboId === port.materialNodeId || !internalMaterialIds.has(migration.turboId)) return [port];
          const turboPort = { ...port, materialNodeId: migration.turboId };
          if (!internalMaterialIds.has(port.materialNodeId)) return [turboPort];
          return [port, { ...turboPort, id: nextId('port'), position: { ...port.position, y: port.position.y + 110 } }];
        });
        return [{ ...node, data: { ...node.data, implementation: { ...implementation, ports: migratedPorts } } }];
      }
      if (node.data.kind === 'process') return [{ ...node, data: migrateProcess(node.id, node.data) }];
      const migration = migrations.get(node.id);
      if (node.data.kind !== 'material' || !migration) return [node];
      if (migration.turboId === node.id) return [{ ...node, data: { ...node.data, materialId: SPACE_RACER_TURBO.materialId } }];
      return [node, {
        id: migration.turboId, type: 'material', position: { x: node.position.x, y: node.position.y + 110 },
        data: materialNodeData(SPACE_RACER_TURBO.materialId),
      }];
    }),
    edges: graph.edges.flatMap((edge) => {
      const input = migrations.get(edge.source);
      if (input && turboTargets.has(edge.target)) return [{ ...edge, source: input.turboId }];
      const output = migrations.get(edge.target);
      const producer = dataById.get(edge.source);
      return output && output.turboId !== edge.target && producer?.kind === 'process'
        && (producer.processId === 'd:standard' || producer.processId === 'd:bionic')
        ? [edge, { ...edge, id: nextId('e'), target: output.turboId }]
        : [edge];
    }),
  });
  return projectSystemGraph(visit(source), { nodes, edges }) as GraphBundle;
}

/**
 * 把历史复制人内建厕所账本刷新为普通“厕所使用”事件端口。
 *
 * 旧厕所联系边必须保留给后续 `migrateLegacyRelationEdges`，由统一规则翻转为
 * 人物→使用事件→厕所；这里仅幂等刷新人物端口，不再删除厕所设施。
 */
function migrateEmbeddedDuplicantWaste(nodes: AppNode[], edges: Edge[]): GraphBundle {
  let newNodes = nodes;
  let newEdges = edges;
  // reconcilePorts 可能需要新建物质节点，先把全局 ID 推过旧图已有编号。
  bumpIdCounterFrom(newNodes, newEdges);
  const duplicantIds = newNodes.flatMap((node) => {
    if (node.data.kind !== 'process') return [];
    const data = node.data as ProcessNodeData;
    return data.processId === 'd:standard'
      || (data.processId === 'd:bionic' && data.bionic?.services?.u60Recreation?.spaceRacerTurbo) ? [node.id] : [];
  });

  for (const duplicantId of duplicantIds) {
    const duplicantNode = newNodes.find((node) => node.id === duplicantId);
    if (!duplicantNode || duplicantNode.data.kind !== 'process') continue;
    const data = duplicantNode.data as ProcessNodeData;
    const process = processById.get(data.processId);
    if (!process) continue;
    if (data.processId === 'd:bionic') {
      const bionic = normalizeBionicConfigForStore(data.bionic);
      const reconciled = reconcilePorts(newNodes, newEdges, duplicantNode, desiredBionicPorts(bionic), { bionic });
      newNodes = reconciled.nodes;
      newEdges = reconciled.edges;
      continue;
    }
    const config = normalizeDuplicantConfig(data.duplicant);
    const foodIds = duplicantFoodIdsOf(data);
    const reconciled = reconcilePorts(
      newNodes,
      newEdges,
      duplicantNode,
      desiredDuplicantProviderPorts(process, { ...data, duplicant: config, foodIds, foodId: undefined }),
      { duplicant: config, foodIds, foodId: undefined },
    );
    newNodes = reconciled.nodes;
    newEdges = reconciled.edges;

  }
  return { nodes: newNodes, edges: newEdges };
}

/**
 * 旧图把卫生/娱乐设施规模解释为“服务人数”，端口又预乘人物使用频率。
 * 新模型统一为连续的总服务人次/周期：设施端口恒为每人次账本，
 * 人物通过输出普通“设施使用”事件表达自己的长期使用频率，设施消费事件并执行账本。
 */
function migrateServiceVisitFacilities(nodes: AppNode[], edges: Edge[]): GraphBundle {
  let newNodes = nodes;
  let newEdges = edges;
  bumpIdCounterFrom(newNodes, newEdges);
  const serviceNodeIds = newNodes.flatMap((node) => {
    if (node.data.kind !== 'process') return [];
    const process = processById.get((node.data as ProcessNodeData).processId);
    return isServiceVisitProcess(process) ? [node.id] : [];
  });

  for (const nodeId of serviceNodeIds) {
    const facilityNode = newNodes.find((node) => node.id === nodeId && node.data.kind === 'process');
    if (!facilityNode || facilityNode.data.kind !== 'process') continue;
    const data = facilityNode.data as ProcessNodeData;
    const process = processById.get(data.processId);
    if (!process) continue;
    const alreadyMigrated = data.duplicantFacility?.serviceScaleVersion === 2;
    const ports = duplicantFacilityByProcessId.has(process.id)
      ? duplicantFacilityPorts(process.id, data.duplicantFacility)
      : { inputs: process.inputs, outputs: process.outputs };
    const desired = new Map<string, { materialId: string; rate: number; dir: 'in' | 'out' }>();
    for (const port of ports.inputs) desired.set(`${port.materialId}|in`, { materialId: port.materialId, rate: port.rate, dir: 'in' });
    for (const port of ports.outputs) desired.set(`${port.materialId}|out`, { materialId: port.materialId, rate: port.rate, dir: 'out' });
    const linked = newEdges.some((edge) => {
      if (edge.source !== nodeId) return false;
      const edgeData = edge.data as {
        dupeFacilityLink?: boolean;
        minionFacilityLink?: boolean;
      } | undefined;
      return edgeData?.dupeFacilityLink === true || edgeData?.minionFacilityLink === true;
    });
    const reconciled = reconcilePorts(newNodes, newEdges, facilityNode, desired, {
      duplicantFacility: {
        serviceScaleVersion: 2,
        ...(data.duplicantFacility?.lit === true ? { lit: true } : {}),
        ...(data.processId === 'b:HotTub#0' ? { occupancy: normalizeHotTubOccupancy(data.duplicantFacility?.occupancy) } : {}),
        ...(data.processId === U60_RECREATION.spaceRacer.processId && data.duplicantFacility?.spaceRacerTurbo === true
          ? { spaceRacerTurbo: true } : {}),
      },
      ...(!alreadyMigrated && linked ? { count: undefined, pinned: false } : {}),
    });
    newNodes = reconciled.nodes;
    newEdges = reconciled.edges.map((edge) => {
      if (edge.source !== nodeId && edge.target !== nodeId) return edge;
      const edgeData = edge.data as Record<string, unknown> | undefined;
      if (!edgeData?.calculationEvidence) return edge;
      return { ...edge, data: { ...edgeData, calculationEvidence: undefined } };
    });
  }

  return { nodes: newNodes, edges: newEdges };
}

type LegacyServiceBridge = {
  materialId: string;
  sourceProcessIds: string[];
  targetProcessIds: string[];
};

/**
 * v7 兼容迁移：旧图曾用 process→process 的特殊联系边表达照料、叮咬和设施使用。
 * 新图先把每个旧关系原位改造成 process→虚拟资源→process，再用各领域 Provider
 * 对账端口；“邻近贵族”没有可守恒数量，直接迁为养殖节点开关。
 */
function migrateLegacyRelationEdges(nodes: AppNode[], edges: Edge[]): GraphBundle {
  let newNodes = nodes;
  let newEdges = edges;
  bumpIdCounterFrom(newNodes, newEdges);

  const sourceEdges = [...newEdges];
  const sourceNodesById = new Map(newNodes.map((node) => [node.id, node]));
  const relationEdgeIds = new Set(sourceEdges.flatMap((edge) => {
    const data = edge.data as Record<string, unknown> | undefined;
    return data?.pollLink || data?.biteLink || data?.princeLink
      || data?.dupeFacilityLink || data?.minionFacilityLink || data?.link
      ? [edge.id]
      : [];
  }));
  if (relationEdgeIds.size === 0) {
    // 即使没有残留边，也清掉旧的瞬态覆盖字段，并让已配置节点获得当前普通端口。
    // 下方统一对账是幂等的，故继续执行。
  }

  const bridges: LegacyServiceBridge[] = [];
  const migratedMaterialNodeIds = new Set<string>();
  const critterPatches = new Map<string, Partial<CritterConfig>>();
  const plantPatches = new Map<string, Partial<PlantConfig>>();
  const bittenStandardMinionIds = new Set<string>();
  const bittenBionicMinionIds = new Set<string>();
  const facilityStandardMinionIds = new Set<string>();
  const facilityBionicMinionIds = new Set<string>();

  const processOfNode = (id: string): { node: AppNode; data: ProcessNodeData; process: Process } | undefined => {
    const node = sourceNodesById.get(id);
    if (!node || node.data.kind !== 'process') return undefined;
    const data = node.data as ProcessNodeData;
    const process = processById.get(data.processId);
    return process ? { node, data, process } : undefined;
  };
  const addCritterPatch = (nodeId: string, patch: Partial<CritterConfig>) => {
    critterPatches.set(nodeId, { ...(critterPatches.get(nodeId) ?? {}), ...patch });
  };
  const addPlantPatch = (nodeId: string, patch: Partial<PlantConfig>) => {
    plantPatches.set(nodeId, { ...(plantPatches.get(nodeId) ?? {}), ...patch });
  };

  for (const edge of sourceEdges) {
    const data = edge.data as Record<string, unknown> | undefined;
    if (!data || !relationEdgeIds.has(edge.id)) continue;
    const sourceProcess = processOfNode(edge.source);
    const targetProcess = processOfNode(edge.target);

    if (data.pollLink && sourceProcess?.process.kind === 'critter' && targetProcess?.process.kind === 'plant') {
      const key = sourceProcess.process.entityId === 'DivergentWorm' ? 'grubgrub' : 'sweetle';
      const materialId = key === 'grubgrub' ? GRUBGRUB_TENDING_ID : SWEETLE_TENDING_ID;
      addCritterPatch(edge.source, { provideTending: true });
      addPlantPatch(edge.target, { pollination: key, pollinationCoverage: undefined });
      bridges.push({ materialId, sourceProcessIds: [edge.source], targetProcessIds: [edge.target] });
      continue;
    }

    if (data.biteLink && sourceProcess?.process.entityId === 'Mosquito' && targetProcess) {
      addCritterPatch(edge.source, {
        provideBites: true,
        biteBreedBoost: undefined,
        biteHappyDelta: undefined,
      });
      if (targetProcess.process.kind === 'critter') {
        addCritterPatch(edge.target, {
          receiveBites: true,
          biteBreedBoost: undefined,
          biteHappyDelta: undefined,
        });
      } else if (targetProcess.data.processId === 'd:standard') {
        bittenStandardMinionIds.add(edge.target);
      } else if (targetProcess.data.processId === 'd:bionic') {
        bittenBionicMinionIds.add(edge.target);
      }
      bridges.push({
        materialId: MOSQUITO_BITE_ID,
        sourceProcessIds: [edge.source],
        targetProcessIds: [edge.target],
      });
      continue;
    }

    if (data.princeLink && targetProcess?.process.kind === 'critter') {
      addCritterPatch(edge.target, { princeNearby: true });
      continue;
    }

    if ((data.dupeFacilityLink || data.minionFacilityLink) && sourceProcess && targetProcess) {
      const materialId = facilityUseMaterialId(sourceProcess.data.processId, sourceProcess.data.duplicantFacility?.spaceRacerTurbo);
      if (materialId) {
        if (targetProcess.data.processId === 'd:standard') {
          facilityStandardMinionIds.add(edge.target);
        } else if (targetProcess.data.processId === 'd:bionic') {
          facilityBionicMinionIds.add(edge.target);
        }
        bridges.push({
          materialId,
          sourceProcessIds: [edge.target],
          targetProcessIds: [edge.source],
        });
      }
      continue;
    }

    // 旧拟蛾授粉使用 Butterfly 物质→植物的 data.link 边。
    const sourceMaterial = sourceNodesById.get(edge.source);
    if (data.link && sourceMaterial?.data.kind === 'material' && targetProcess?.process.kind === 'plant') {
      const sourceMaterialId = (sourceMaterial.data as MaterialNodeData).materialId;
      if (sourceMaterialId !== 'Butterfly') continue;
      addPlantPatch(edge.target, { pollination: 'mimika', pollinationCoverage: undefined });
      const producerIds = sourceEdges.flatMap((candidate) => (
        candidate.target === edge.source && processOfNode(candidate.source)
          ? [candidate.source]
          : []
      ));
      const hasOtherConsumer = sourceEdges.some((candidate) => (
        candidate.source === edge.source
        && !relationEdgeIds.has(candidate.id)
      ));
      if (!hasOtherConsumer) {
        for (const producerId of producerIds) {
          const producer = processOfNode(producerId);
          if (producer?.process.entityId === 'ButterflyPlant') {
            addPlantPatch(producerId, { provideTending: true });
          }
        }
      }
      bridges.push({
        materialId: MIMIKA_TENDING_ID,
        sourceProcessIds: hasOtherConsumer ? [] : producerIds,
        targetProcessIds: [edge.target],
      });
    }
  }

  // 先建普通资源桥，再删旧关系边。多个旧边若处于同一连通分量，会自动复用同一个资源节点。
  for (const bridge of bridges) {
    const endpointIds = [...new Set([...bridge.sourceProcessIds, ...bridge.targetProcessIds])]
      .filter((id) => newNodes.some((node) => node.id === id));
    if (endpointIds.length === 0) continue;
    const scope = componentOf(newNodes, newEdges, endpointIds[0]);
    let materialNode = newNodes.find((node) => (
      scope.has(node.id)
      && node.data.kind === 'material'
      && (node.data as MaterialNodeData).materialId === bridge.materialId
    ));
    if (!materialNode) {
      const points = endpointIds
        .map((id) => newNodes.find((node) => node.id === id)?.position)
        .filter((position): position is XYPosition => !!position);
      const position = points.length > 0
        ? {
            x: points.reduce((sum, point) => sum + point.x, 0) / points.length,
            y: points.reduce((sum, point) => sum + point.y, 0) / points.length,
          }
        : { x: 0, y: 0 };
      materialNode = {
        id: nextId('mat'),
        type: 'material',
        position,
        data: materialNodeData(bridge.materialId),
      };
      newNodes = [...newNodes, materialNode];
      migratedMaterialNodeIds.add(materialNode.id);
    }
    for (const sourceId of bridge.sourceProcessIds) {
      if (!newEdges.some((edge) => edge.source === sourceId && edge.target === materialNode!.id)) {
        newEdges = [...newEdges, {
          id: nextId('e'),
          source: sourceId,
          target: materialNode.id,
          type: 'rate',
          animated: false,
          data: { pending: true },
        }];
      }
    }
    for (const targetId of bridge.targetProcessIds) {
      if (!newEdges.some((edge) => edge.source === materialNode!.id && edge.target === targetId)) {
        newEdges = [...newEdges, {
          id: nextId('e'),
          source: materialNode.id,
          target: targetId,
          type: 'rate',
          animated: false,
          data: { pending: true },
        }];
      }
    }
  }
  newEdges = newEdges.filter((edge) => !relationEdgeIds.has(edge.id));

  // 所有已配置领域节点都走一次当前 Provider 对账；这同时清理旧覆盖率和瞬态叮咬字段。
  const configuredProcessIds = newNodes.flatMap((node) => (
    node.data.kind === 'process' ? [node.id] : []
  ));
  for (const nodeId of configuredProcessIds) {
    const processNode = newNodes.find((node) => node.id === nodeId && node.data.kind === 'process');
    if (!processNode || processNode.data.kind !== 'process') continue;
    const data = processNode.data as ProcessNodeData;
    const process = processById.get(data.processId);
    if (!process) continue;

    if (process.kind === 'critter' && data.critter) {
      const patch = critterPatches.get(nodeId) ?? {};
      const legacyProvidesBites = process.entityId === 'Mosquito' && (data.critter.biteBreedBoost ?? 0) > 0;
      const legacyReceivesBites = (data.critter.biteHappyDelta ?? 0) < 0;
      if (
        Object.keys(patch).length === 0
        && !legacyProvidesBites
        && !legacyReceivesBites
        && data.critter.biteBreedBoost == null
        && data.critter.biteHappyDelta == null
      ) continue;
      const merged: CritterConfig = normalizeCritterSpecialConfig(process.entityId, {
        ...data.critter,
        ...patch,
        ...(legacyProvidesBites ? { provideBites: true } : {}),
        ...(legacyReceivesBites ? { receiveBites: true } : {}),
        biteBreedBoost: undefined,
        biteHappyDelta: undefined,
      });
      merged.happiness = computeHappiness(merged, process.entityId);
      const next = reconcilePorts(
        newNodes,
        newEdges,
        processNode,
        desiredCritterMaterialPorts(process.entityId, merged),
        { critter: merged },
      );
      newNodes = next.nodes;
      newEdges = next.edges;
      continue;
    }

    if (process.kind === 'plant' && data.plant) {
      const patch = plantPatches.get(nodeId) ?? {};
      const requestedPollination = Object.prototype.hasOwnProperty.call(patch, 'pollination')
        ? patch.pollination
        : data.plant.pollination;
      const normalizedPollination = normalizePlantPollination(
        process.entityId,
        requestedPollination,
      );
      if (
        Object.keys(patch).length === 0
        && data.plant.pollinationCoverage == null
        && data.plant.considerPollinator == null
        && normalizedPollination === (data.plant.pollination ?? null)
      ) continue;
      const merged = normalizeMimikaLifecycleConfig(process.entityId, {
        ...data.plant,
        ...patch,
        ...(process.entityId === 'ButterflyPlant' ? { output: 'crop' as const, considerSeeds: false } : {}),
        pollination: normalizedPollination,
        pollinationCoverage: undefined,
        considerPollinator: undefined,
      });
      const next = reconcilePorts(
        newNodes,
        newEdges,
        processNode,
        desiredPlantPorts(process, merged),
        { plant: merged },
      );
      newNodes = next.nodes;
      newEdges = next.edges;
      continue;
    }

    if (data.processId === 'd:standard' && data.duplicant) {
      if (
        !bittenStandardMinionIds.has(nodeId)
        && !facilityStandardMinionIds.has(nodeId)
      ) continue;
      const config = normalizeDuplicantConfig(data.duplicant);
      if (bittenStandardMinionIds.has(nodeId)) {
        config.services = { ...(config.services ?? {}), receiveBites: true };
      }
      const foodIds = duplicantFoodIdsOf(data);
      const next = reconcilePorts(
        newNodes,
        newEdges,
        processNode,
        desiredDuplicantProviderPorts(process, { ...data, duplicant: config, foodIds, foodId: undefined }),
        { duplicant: config, foodIds, foodId: undefined },
      );
      newNodes = next.nodes;
      newEdges = next.edges;
      continue;
    }

    if (data.processId === 'd:bionic' && data.bionic) {
      if (
        !bittenBionicMinionIds.has(nodeId)
        && !facilityBionicMinionIds.has(nodeId)
      ) continue;
      const config = normalizeBionicConfigForStore(data.bionic);
      if (bittenBionicMinionIds.has(nodeId)) {
        config.services = { ...(config.services ?? {}), receiveBites: true };
      }
      const next = reconcilePorts(
        newNodes,
        newEdges,
        processNode,
        desiredBionicPorts(config),
        { bionic: config },
      );
      newNodes = next.nodes;
      newEdges = next.edges;
    }
  }

  // 迁移桥若因损坏的旧配置未被 Provider 认领，不应留下“待配置”红边。
  newEdges = newEdges.filter((edge) => !(edge.data as { pending?: boolean } | undefined)?.pending);
  const incidentIds = new Set(newEdges.flatMap((edge) => [edge.source, edge.target]));
  newNodes = newNodes.filter((node) => (
    !migratedMaterialNodeIds.has(node.id)
    || incidentIds.has(node.id)
  ));
  return { nodes: newNodes, edges: newEdges };
}

function itemPortMismatchNotice(
  matNode: AppNode,
  proc: Process,
  side: 'source' | 'dest',
): string | undefined {
  if (matNode.data.kind !== 'material') return undefined;
  const materialData = matNode.data as MaterialNodeData;
  const selected = effectiveItemMaterialBinding(materialData.materialId, materialData.itemMaterial);
  if (side === 'source') {
    const produced = proc.outputs.find((port) => port.materialId === materialData.materialId)?.itemMaterial;
    if (!produced || !selected || produced.primaryElementId === selected.primaryElementId) return undefined;
    return `${nameOf(materialData.materialId)}已锁定为${nameOf(selected.primaryElementId)}，不能连接${nameOf(produced.primaryElementId)}配方的产物`;
  }
  if (proc.kind !== 'transition') return undefined;
  const required = proc.inputs.find((port) => port.materialId === materialData.materialId)?.itemMaterial;
  if (!required) return undefined;
  if (selected?.primaryElementId === required.primaryElementId) return undefined;
  return selected
    ? `${nameOf(materialData.materialId)}已锁定为${nameOf(selected.primaryElementId)}，不能使用${nameOf(required.primaryElementId)}的相变`
    : `请先为${nameOf(materialData.materialId)}锁定主要材料，再添加对应相变`;
}

// 为某物质节点添加来源/去处：过程放在物质左/右侧（输入/输出物质自动复用该锚点）
function addProcess(
  get: () => AppState,
  set: (partial: Partial<AppState>) => void,
  materialNodeId: string, processId: string, side: 'source' | 'dest',
) {
  const { nodes, edges } = get();
  const matNode = nodes.find((n) => n.id === materialNodeId);
  if (!matNode) return;
  const proc = processById.get(processId);
  if (!proc) return;
  const mismatchNotice = itemPortMismatchNotice(matNode, proc, side);
  if (mismatchNotice) {
    set({ notice: mismatchNotice });
    return;
  }
  const cx = matNode.position.x + (side === 'source' ? -340 : 340); // 来源在左、去处在右
  // 只在该物质所在系统(连通分量)内复用同名物质,不牵连别的系统
  const scope = componentOf(nodes, edges, materialNodeId);
  const materialId = matNode.data.kind === 'material' ? (matNode.data as MaterialNodeData).materialId : '';
  const r = placeProcess(nodes, edges, proc, cx, matNode.position.y, scope, {
    materialNodeId,
    materialId,
    dir: side === 'source' ? 'out' : 'in',
  });
  set({ nodes: r.nodes, edges: r.edges });
  if (proc.kind === 'critter' && supportsCritterEggChances(proc.entityId)) {
    get().setCritterConfig(r.procId, defaultCritterConfigForProcess(proc)!);
    return;
  }
  if (proc.entityId === SAP_TREE_ID) {
    get().setSapTreeConfig(r.procId, DEFAULT_SAP_TREE_CONFIG);
    return;
  }
  if (proc.entityId === ALGAE_HABITAT_ID) {
    const materialId = matNode.data.kind === 'material' ? (matNode.data as MaterialNodeData).materialId : undefined;
    get().setAlgaeHabitatConfig(r.procId, {
      ...DEFAULT_ALGAE_HABITAT_CONFIG,
      ambientCO2: side === 'dest' && materialId === 'CarbonDioxide',
    });
    return;
  }
  if (proc.entityId === DATA_MINER_ID) {
    get().setDataMinerConfig(r.procId, DEFAULT_DATA_MINER_CONFIG);
    return;
  }
  if (proc.entityId === ICE_MACHINE_ID) {
    const materialId = matNode.data.kind === 'material' ? (matNode.data as MaterialNodeData).materialId : undefined;
    get().setIceMachineConfig(r.procId, {
      ...DEFAULT_ICE_MACHINE_NODE_CONFIG,
      outputMaterialId: materialId === 'Snow' ? 'Snow' : 'Ice',
    });
    return;
  }
  if (proc.entityId === RESEARCH_REACTOR_ID) {
    get().setResearchReactorConfig(r.procId, DEFAULT_RESEARCH_REACTOR_NODE_CONFIG);
    return;
  }
  if (proc.entityId === GEOTHERMAL_HEAT_PUMP_ID) {
    get().setGeothermalHeatPumpConfig(r.procId, DEFAULT_GEOTHERMAL_HEAT_PUMP_NODE_CONFIG);
    return;
  }
  if (proc.entityId === FARM_STATION_ENTITY_ID) {
    get().setFarmStationConfig(r.procId, DEFAULT_FARM_STATION_CONFIG);
    return;
  }
  get().solve(); // 加过程后即刷新比例/可解部分/平衡
}

// 本地持久化(方案 A):只存**源数据**(nodes/edges + UI 的 tool),不存派生态(balance/conflict——恢复后重 solve 重算)、
//  不存静态 library(每次从默认目录初始化)。存储=localStorage(按域名隔离,刷新不丢,无需登录/后端)。
export const useStore = create<AppState>()(persist(
  (rawSet, readState, api) => {
  let graphEditDraft: AppState | undefined;
  const get = () => graphEditDraft ?? readState();
  const normalizeGraphUpdate = (partial: Partial<AppState> | ((state: AppState) => Partial<AppState>)) => {
    const current = get();
    const update = typeof partial === 'function' ? partial(current) : partial;
    if (!update.nodes && !update.edges) return update;
    const pruned = pruneIgnoredProcessPorts(update.nodes ?? current.nodes, update.edges ?? current.edges);
    const proposal = syncSweetleEggChanceContext(pruned.nodes, pruned.edges);
    proposal.nodes = normalizeTransportSettings(proposal.nodes);
    const sourceGraph = withDefaultTerminalInputSettlements(
      promoteSystemOpenMaterials(systemSourceFromView(proposal.nodes, proposal.edges)));
    const projected = projectSystemGraph(sourceGraph, proposal,
      new Map((update.balance ?? current.balance).map((entry) => [entry.nodeId, entry.net])));
    // 构建系统时，尚未折叠的接口方向是编辑命令的临时输入，不进入实体源图。
    const proposalById = new Map(proposal.nodes.map((node) => [node.id, node]));
    const boundaryIds = foldBoundaryNodeIds(projected.nodes as AppNode[]);
    const nodes = projected.nodes.map((node) => {
      const proposed = proposalById.get(node.id);
      return node.data.kind === 'material' && !boundaryIds.has(node.id)
        && proposed?.data.kind === 'material' && proposed.data.foldPortDirection
        ? { ...node, data: { ...node.data, foldPortDirection: proposed.data.foldPortDirection } }
        : node;
    });
    return { ...update, sourceGraph, nodes, edges: projected.edges };
  };
  const baseSet = ((partial: any, replace?: any) => {
    const update = normalizeGraphUpdate(partial);
    if (graphEditDraft) graphEditDraft = replace ? update as AppState : { ...graphEditDraft, ...update } as AppState;
    else rawSet(update as AppState, replace);
  }) as typeof rawSet;
  const externalSet = api.setState;
  api.setState = ((partial: any, replace?: any) => externalSet(normalizeGraphUpdate(partial), replace)) as typeof api.setState;
  const atomicSystemEdit = <T,>(edit: () => T): T => {
    if (graphEditDraft) return edit();
    graphEditDraft = readState();
    try {
      const result = edit();
      const committed = graphEditDraft;
      graphEditDraft = undefined;
      rawSet(committed);
      return result;
    } catch (error) {
      graphEditDraft = undefined;
      throw error;
    }
  };
  const pushHistorySnapshot = (before: CanvasSnapshot) => {
    const s = get();
    const last = s.historyPast[s.historyPast.length - 1];
    const historyPast = sameSnapshot(last, before)
      ? s.historyPast
      : [...s.historyPast, cloneJSON(before)].slice(-HISTORY_LIMIT);
    baseSet({ historyPast, historyFuture: [] });
  };

  const recordHistoryAfterSet = (before: CanvasSnapshot) => {
    if (historyApplying || historySuppressionDepth > 0) return;
    const after = canvasSnapshotOf(get());
    if (sameSnapshot(before, after)) return;
    if (historyBatchDepth > 0) {
      if (!historyBatchBefore) historyBatchBefore = before;
      return;
    }
    if (historyAutoOpen) return;
    pushHistorySnapshot(before);
    historyAutoOpen = true;
    queueMicrotask(() => { historyAutoOpen = false; });
  };

  const set = ((partial: any, replace?: any) => {
    const shouldCapture = !historyApplying
      && historySuppressionDepth === 0
      && historyBatchDepth === 0
      && !historyAutoOpen;
    const before = shouldCapture ? canvasSnapshotOf(get()) : null;
    const previousSource = get().sourceGraph;
    baseSet(partial, replace);
    const current = get();
    if (previousSource !== current.sourceGraph
      && solveInputKey(previousSource) !== solveInputKey(current.sourceGraph)) {
      // Every authored model edit invalidates the running snapshot immediately,
      // including commands that add a bare node before configuring its ports.
      solveRequestSequence += 1;
      if (autoSolveTimer != null) clearTimeout(autoSolveTimer);
      autoSolveTimer = null;
      if (current.solveStatus === 'running') cancelSolveGraphWorker();
      setWithoutHistory({
        solveStatus: 'idle', solveDirty: current.nodes.length > 0, solveIncomplete: null,
        conflict: null, diagnostics: [],
        notice: clearIntegerSearchIncompleteNotice(current.notice),
      });
      const editedRevision = solveRequestSequence;
      // Most commands call solve() after their complete edit. The microtask is
      // the fallback for bare-node additions and batches; never solve halfway
      // through a synchronous multi-port edit.
      queueMicrotask(() => {
        const latest = get();
        if (editedRevision === solveRequestSequence && latest.autoSolve
          && latest.solveDirty && latest.solveStatus === 'idle') latest.solve();
      });
    }
    if (before) recordHistoryAfterSet(before);
  }) as typeof baseSet;

  const setWithoutHistory = ((partial: any, replace?: any) => {
    historySuppressionDepth += 1;
    try {
      baseSet(partial, replace);
    } finally {
      historySuppressionDepth -= 1;
    }
  }) as typeof baseSet;

  const applyHistorySnapshot = (snapshot: CanvasSnapshot) => {
    solveRequestSequence += 1;
    cancelSolveGraphWorker();
    if (autoSolveTimer != null) clearTimeout(autoSolveTimer);
    autoSolveTimer = null;
    const next = projectSystemGraph(snapshotSystemGraph(snapshot.graph));
    baseSet({
      nodes: next.nodes,
      edges: next.edges,
      moduleLabels: snapshot.moduleLabels,
      previewGroup: null,
      diagnosticFocus: null,
      inspectedEdge: null,
      notice: null,
      solveStatus: 'idle',
    });
    bumpIdCounterFrom(next.nodes, next.edges);
    if (get().autoSolve) {
      baseSet({
        ...pendingSolveDerivedState(get().nodes),
        solveDirty: get().nodes.length > 0,
        notice: clearIntegerSearchIncompleteNotice(get().notice),
      });
      get().calculateNow();
    } else {
      baseSet({
        ...pendingSolveDerivedState(get().nodes),
        solveDirty: get().nodes.length > 0,
        notice: clearIntegerSearchIncompleteNotice(get().notice),
      });
    }
  };

  return ({
  library: defaultLibrary,
  sourceGraph: { nodes: [], edges: [] },
  nodes: [],
  edges: [],
  autoSolve: true,
  showAutoSolveControl: true,
  showUsageHints: true,
  solveDirty: false,
  solveStatus: 'idle',
  solveIncomplete: null,
  userSystemTemplates: [],
  moduleLabels: {},
  balance: [],
  poolBalance: [],
  poolPorts: [],
  solveTrace: EMPTY_SOLVER_TRACE,
  conflict: null,
  diagnostics: [],
  undetermined: [],
  notice: null,
  setNotice: (msg) => set({ notice: msg }),
  historyPast: [],
  historyFuture: [],
  undo: () => {
    const s = get();
    const target = s.historyPast[s.historyPast.length - 1];
    if (!target) return;
    const current = canvasSnapshotOf(s);
    historyApplying = true;
    historyAutoOpen = false;
    historyBatchDepth = 0;
    historyBatchBefore = null;
    try {
      baseSet({
        historyPast: s.historyPast.slice(0, -1),
        historyFuture: [current, ...s.historyFuture].slice(0, HISTORY_LIMIT),
      });
      applyHistorySnapshot(target);
    } finally {
      historyApplying = false;
    }
  },
  redo: () => {
    const s = get();
    const target = s.historyFuture[0];
    if (!target) return;
    const current = canvasSnapshotOf(s);
    historyApplying = true;
    historyAutoOpen = false;
    historyBatchDepth = 0;
    historyBatchBefore = null;
    try {
      baseSet({
        historyPast: [...s.historyPast, current].slice(-HISTORY_LIMIT),
        historyFuture: s.historyFuture.slice(1),
      });
      applyHistorySnapshot(target);
    } finally {
      historyApplying = false;
    }
  },
  beginHistoryBatch: () => {
    if (historyApplying || historySuppressionDepth > 0) return;
    if (historyBatchDepth === 0) historyBatchBefore = canvasSnapshotOf(get());
    historyBatchDepth += 1;
  },
  endHistoryBatch: () => {
    if (historyBatchDepth <= 0) return;
    historyBatchDepth -= 1;
    if (historyBatchDepth > 0) return;
    const before = historyBatchBefore;
    historyBatchBefore = null;
    if (!before || historyApplying || historySuppressionDepth > 0) return;
    const after = canvasSnapshotOf(get());
    if (!sameSnapshot(before, after)) pushHistorySnapshot(before);
  },
  tool: 'hand',
  setTool: (t) => set({ tool: t, ...(t === 'hand' ? {} : { inspectedEdge: null }) }),
  previewGroup: null,
  diagnosticFocus: null,
  inspectDiagnosticNode: (nodeId, openSettings) => {
    const state = get();
    const target = diagnosticNodeLocation(state.nodes, nodeId);
    if (!target) return false;
    set({
      ...(openSettings ? { nodes: selectDiagnosticNode(state.nodes, target) } : {}),
      inspectedEdge: null,
      previewGroup: target.groupPath[0] ?? null,
      diagnosticFocus: { ...target, openSettings, revision: (state.diagnosticFocus?.revision ?? 0) + 1 },
    });
    return true;
  },
  setPreviewGroup: (groupId) => set({
    previewGroup: groupId,
    inspectedEdge: null,
    ...(get().previewGroup !== groupId ? { nodes: clearSystemMemberSelection(get().nodes) } : {}),
  }),
  inspectedEdge: null,
  inspectEdge: (ref) => set((state) => ({
    inspectedEdge: { edgeId: ref.edgeId, groupPath: [...(ref.groupPath ?? [])] },
    // 连线与节点是同级选中对象；选连线时清掉主图和折叠子图中的节点选中。
    nodes: mapNodesDeep(state.nodes, (node) => (node.selected ? { ...node, selected: false } : node)),
  })),
  clearInspectedEdge: () => set({ inspectedEdge: null }),
  activateEdge: (ref, cutEnd) => {
    const normalized = { edgeId: ref.edgeId, groupPath: [...(ref.groupPath ?? [])] };
    const state = get();
    const scope = normalized.groupPath.length ? foldSubgraphAtPath(state.nodes, normalized.groupPath) : state;
    const edge = scope?.edges.find((candidate) => candidate.id === normalized.edgeId);
    if (!edge) {
      set({ inspectedEdge: null });
      return;
    }
    if (isRetiredBiologicalHeatEdge(edge)) {
      if (state.tool === 'cut') state.splitEdge(edge.id, cutEnd, normalized.groupPath);
      return;
    }
    if (state.tool === 'cut') {
      set({ inspectedEdge: null });
      state.splitEdge(edge.id, cutEnd, normalized.groupPath);
    } else if (state.tool === 'priority' && normalized.groupPath.length === 0) {
      if (isMeaningfulEdgePriority(state.nodes, state.edges, edge)) state.setEdgePriority(edge.id, state.priorityLevel);
    } else if (state.tool === 'hand') {
      state.inspectEdge(normalized);
    }
  },
  priorityLevel: 9,
  setPriorityLevel: (n) => set({ priorityLevel: n }),

  deleteCanvasElements: (nodeIds, edgeIds) => {
    const nodeIdSet = new Set(nodeIds);
    const edgeIdSet = new Set(edgeIds);
    if (nodeIdSet.size === 0 && edgeIdSet.size === 0) return;

    const state = get();
    const shouldDeleteEdge = (edge: Edge) => (
      edgeIdSet.has(edge.id) || nodeIdSet.has(edge.source) || nodeIdSet.has(edge.target)
    );
    const deletedEdges = state.edges.filter(shouldDeleteEdge);
    const deletesKnownNode = state.nodes.some((node) => nodeIdSet.has(node.id));
    if (!deletesKnownNode && deletedEdges.length === 0) return;

    const previewGroup = state.previewGroup;
    set({
      nodes: state.nodes.filter((node) => !nodeIdSet.has(node.id)),
      edges: state.edges.filter((edge) => !shouldDeleteEdge(edge)),
      ...(previewGroup && nodeIdSet.has(previewGroup) ? { previewGroup: null } : {}),
    });

    get().solve();
  },

  onNodesChange: (changes) => {
    const deletions = changes.filter((change) => change.type === 'remove');
    if (deletions.length) {
      get().deleteCanvasElements(deletions.map((change) => change.id), []);
      changes = changes.filter((change) => change.type !== 'remove');
      if (!changes.length) return;
    }
    const selectsNode = changes.some((change) => change.type === 'select' && change.selected);
    const removedNodeIds = new Set(changes.filter((change) => change.type === 'remove').map((change) => change.id));
    const previewGroup = get().previewGroup;
    set({
      nodes: applyNodeChanges(changes, selectsNode ? clearSystemMemberSelection(get().nodes) : get().nodes),
      ...(selectsNode ? { inspectedEdge: null } : {}),
      ...(previewGroup && removedNodeIds.has(previewGroup) ? { previewGroup: null } : {}),
    });
    if (changes.some((c) => c.type === 'remove')) get().solve(); // 删除节点 → 重算平衡
  },
  onEdgesChange: (changes) => {
    set({ edges: applyEdgeChanges(changes, get().edges) });
    if (changes.some((c) => c.type === 'remove')) get().solve();
  },
  onConnect: (connection) => {
    const { nodes } = get();
    const sourceNode = nodes.find((node) => node.id === connection.source);
    const targetNode = nodes.find((node) => node.id === connection.target);
    if (sourceNode?.data.kind === 'process' && targetNode?.data.kind === 'process') {
      set({ notice: runtimeT('interaction', 'store.connectThroughResource', '过程节点需要通过中间的资源节点连接。照料、叮咬与设施使用也按普通资源连接。') });
      return;
    }
    if (sourceNode?.data.kind === 'material' && targetNode?.data.kind === 'process'
      && targetNode.data.processId === U60_RECREATION.spaceRacer.processId
      && (sourceNode.data.materialId === SPACE_RACER_NORMAL_USE_ID || sourceNode.data.materialId === SPACE_RACER_TURBO.materialId)
      && sourceNode.data.materialId !== facilityUseMaterialId(targetNode.data.processId, targetNode.data.duplicantFacility?.spaceRacerTurbo)) {
      set({ notice: runtimeT('interaction', 'store.spaceRacerMismatch', '太空过山车的模式必须与使用事件一致。') });
      return;
    }
    if (sourceNode?.data.kind === 'process' && targetNode?.data.kind === 'material'
      && (sourceNode.data.processId === 'd:standard' || sourceNode.data.processId === 'd:bionic')
      && (targetNode.data.materialId === SPACE_RACER_NORMAL_USE_ID || targetNode.data.materialId === SPACE_RACER_TURBO.materialId)) {
      const kind = targetNode.data.materialId === SPACE_RACER_TURBO.materialId ? 'spaceRacerTurbo' : 'spaceRacer';
      const model = sourceNode.data.processId === 'd:standard' ? 'standard' : 'bionic';
      const services = model === 'standard'
        ? minionServicesFromDuplicant(sourceNode.data.duplicant)
        : minionServicesFromBionic(sourceNode.data.bionic);
      if (services.u60Recreation?.[kind] !== true || duplicantFacilityUseSettingForKind(kind, services, model).usesPerCycle <= 0) {
        set({ notice: runtimeT('interaction', 'store.spaceRacerRiderMismatch', '请先在复制人节点启用对应的太空过山车使用事件。') });
        return;
      }
    }
    set({ edges: addEdge({ ...connection, type: 'rate', animated: false }, get().edges) });
    get().solve();
  },

  addMaterialNode: (materialId, position) => {
    const id = nextId('mat');
    set({ nodes: [...get().nodes, { id, type: 'material', position, data: materialNodeData(materialId) }] });
    if (!get().autoSolve) {
      setWithoutHistory({
        ...pendingSolveDerivedState(get().nodes),
        solveDirty: true,
        inspectedEdge: null,
        notice: clearIntegerSearchIncompleteNotice(get().notice),
      });
    }
    return id;
  },

  addTestMaterialNode: (position) => {
    const id = nextId('mat');
    const number = allNodesDeep(get().nodes).filter((node) => (
      node.data.kind === 'material' && !!(node.data as MaterialNodeData).testMaterial
    )).length + 1;
    set({ nodes: [...get().nodes, testMaterialNode(id, position, `测试物质 ${number}`)] });
    get().solve();
    return id;
  },

  duplicateSelectedMaterialNodes: () => {
    const selectedMaterials = get().nodes.filter((n) => n.selected && !n.hidden && n.data.kind === 'material');
    if (selectedMaterials.length === 0) return [];
    const created: AppNode[] = selectedMaterials.map((node) => ({
      id: nextId('mat'),
      type: 'material',
      position: { x: node.position.x + 132, y: node.position.y + 72 },
      selected: true,
      data: cloneJSON(node.data as MaterialNodeData),
    }));
    set({
      nodes: [
        ...get().nodes.map((n) => (n.selected ? { ...n, selected: false } : n)),
        ...created,
      ],
    });
    get().solve();
    return created.map((n) => n.id);
  },

  // 放置驱动节点 = 放一个**裸节点**(只有实体身份,无 I/O、求解器忽略)。配方在详情里点击才生成。
  addProcessNode: (processId, position) => {
    if (!processById.has(processId)) return '';
    const id = nextId('proc');
    // 仿生人落子带默认配置(复用电源·润滑·原油)，卡片/桥接据此读端口。
    const baseProc = processById.get(processId);
    const powerStationConfig = baseProc?.entityId === POWER_CONTROL_STATION_ENTITY_ID
      ? normalizePowerControlStationConfig({ materialId: baseProc.inputs[0]?.materialId })
      : undefined;
    const farmStationConfig = baseProc?.entityId === FARM_STATION_ENTITY_ID
      ? normalizeFarmStationConfig(DEFAULT_FARM_STATION_CONFIG)
      : undefined;
    const data: ProcessNodeData = baseProc?.kind === 'rocket'
      ? { kind: 'process', processId, recipeIds: [processId], rocket: defaultRocketConfig(baseProc.entityId, id) }
      : baseProc?.entityId === SAP_TREE_ID
      ? { kind: 'process', processId, recipeIds: [processId], sapTree: DEFAULT_SAP_TREE_CONFIG, count: 1, pinned: true }
      : baseProc?.entityId === ALGAE_HABITAT_ID
        ? { kind: 'process', processId: ALGAE_HABITAT_PROCESS_ID, recipeIds: [ALGAE_HABITAT_PROCESS_ID], algaeHabitat: DEFAULT_ALGAE_HABITAT_CONFIG }
      : baseProc?.entityId === DATA_MINER_ID
        ? { kind: 'process', processId: DATA_MINER_PROCESS_ID, recipeIds: [DATA_MINER_PROCESS_ID], dataMiner: { ...DEFAULT_DATA_MINER_CONFIG } }
      : baseProc?.entityId === ICE_MACHINE_ID
        ? { kind: 'process', processId: ICE_MACHINE_PROCESS_ID, recipeIds: [ICE_MACHINE_PROCESS_ID], iceMachine: DEFAULT_ICE_MACHINE_NODE_CONFIG }
      : baseProc?.entityId === RESEARCH_REACTOR_ID
        ? { kind: 'process', processId: RESEARCH_REACTOR_PROCESS_ID, recipeIds: [RESEARCH_REACTOR_PROCESS_ID], researchReactor: DEFAULT_RESEARCH_REACTOR_NODE_CONFIG }
      : baseProc?.entityId === GEOTHERMAL_HEAT_PUMP_ID
        ? { kind: 'process', processId: GEOTHERMAL_HEAT_PUMP_PROCESS_ID, recipeIds: [GEOTHERMAL_HEAT_PUMP_PROCESS_ID], geothermalHeatPump: DEFAULT_GEOTHERMAL_HEAT_PUMP_NODE_CONFIG, count: 1, pinned: true }
      : baseProc?.entityId === RADBOLT_GENERATOR_ID
        ? { kind: 'process', processId, recipeIds: [], radboltGenerator: DEFAULT_RADBOLT_GENERATOR_CONFIG }
      : baseProc?.entityId === MANUAL_GENERATOR_ID
        ? { kind: 'process', processId: MANUAL_GENERATOR_PROCESS_ID, recipeIds: [MANUAL_GENERATOR_PROCESS_ID], manualGenerator: DEFAULT_MANUAL_GENERATOR_CONFIG }
      : isRobotEnergyProcess(processId)
        ? { kind: 'process', processId, recipeIds: [processId], robotEnergy: normalizeRobotEnergyConfig(undefined, processId) }
      : powerStationConfig
        ? { kind: 'process', processId, recipeIds: [processId], powerControlStation: powerStationConfig }
      : farmStationConfig
        ? { kind: 'process', processId, recipeIds: [processId], farmStation: farmStationConfig }
      : processId === 'd:bionic'
        ? { kind: 'process', processId, recipeIds: [], bionic: DEFAULT_BIONIC_CONFIG }
        : {
            kind: 'process',
            processId,
            recipeIds: [],
            ...(baseProc?.kind === 'transition' ? { transition: newTransitionNodeConfig(processId) } : {}),
            ...(isServiceVisitProcess(baseProc) ? { duplicantFacility: { serviceScaleVersion: 2 as const } } : {}),
          };
    set({ nodes: [...get().nodes, { id, type: 'process', position, data }] });
    // 复制人/仿生人单一固定配方放下即接通;间歇泉走 geyserPorts 对账(产量时间参数/调谐)建输出边。
    const placedKind = processById.get(processId)?.kind;
    if (baseProc?.kind === 'critter' && supportsCritterEggChances(baseProc.entityId)) get().setCritterConfig(id, defaultCritterConfigForProcess(baseProc)!);
    else if (baseProc?.kind === 'rocket') get().setRocketConfig(id, {});
    else if (baseProc?.entityId === SAP_TREE_ID) get().setSapTreeConfig(id, DEFAULT_SAP_TREE_CONFIG);
    else if (baseProc?.entityId === ALGAE_HABITAT_ID) get().setAlgaeHabitatConfig(id, DEFAULT_ALGAE_HABITAT_CONFIG);
    else if (baseProc?.entityId === DATA_MINER_ID) get().setDataMinerConfig(id, DEFAULT_DATA_MINER_CONFIG);
    else if (baseProc?.entityId === ICE_MACHINE_ID) get().setIceMachineConfig(id, DEFAULT_ICE_MACHINE_NODE_CONFIG);
    else if (baseProc?.entityId === RESEARCH_REACTOR_ID) get().setResearchReactorConfig(id, DEFAULT_RESEARCH_REACTOR_NODE_CONFIG);
    else if (baseProc?.entityId === GEOTHERMAL_HEAT_PUMP_ID) get().setGeothermalHeatPumpConfig(id, DEFAULT_GEOTHERMAL_HEAT_PUMP_NODE_CONFIG);
    else if (baseProc?.entityId === RADBOLT_GENERATOR_ID) { get().setRadboltGeneratorConfig(id, DEFAULT_RADBOLT_GENERATOR_CONFIG); get().setProcessCount(id, 1); }
    else if (baseProc?.entityId === MANUAL_GENERATOR_ID) { get().setManualGeneratorConfig(id, DEFAULT_MANUAL_GENERATOR_CONFIG); get().setProcessCount(id, 1); }
    else if (isRobotEnergyProcess(processId)) { get().setRobotEnergyConfig(id, normalizeRobotEnergyConfig(undefined, processId)); get().setProcessCount(id, 1); }
    else if (powerStationConfig) get().setPowerControlStationConfig(id, powerStationConfig);
    else if (farmStationConfig) get().setFarmStationConfig(id, farmStationConfig);
    else if (placedKind === 'duplicant') get().addRecipeToProcess(id, processId);
    else if (processId === OIL_WELL_PROCESS_ID) {
      get().addRecipeToProcess(id, processId);
      get().setProcessCount(id, 1);
    }
    else if (AUTO_ACTIVATED_PROCESS_IDS.has(processId)) get().addRecipeToProcess(id, processId);
    else if (placedKind === 'geyser') { get().setGeyserConfig(id, {}); get().setProcessCount(id, 1); } // 默认 quick 中位参数·0 调谐·1 个(钉死);改「待求」则由需求反求个数
    else if (placedKind === 'transition') get().setTransitionConfig(id, newTransitionNodeConfig(processId));
    else get().solve();
    return id;
  },

  addTestDriverNode: (position) => {
    const existingDrivers = allNodesDeep(get().nodes).filter((node) => (
      node.data.kind === 'process' && !!(node.data as ProcessNodeData).testDriver
    )).length;
    const processNodeId = nextId('proc');
    const inputPort = { id: nextId('testport'), direction: 'input' as const, amount: 1 };
    const outputPort = { id: nextId('testport'), direction: 'output' as const, amount: 1 };
    const inputMaterialId = nextId('mat');
    const outputMaterialId = nextId('mat');
    const inputMaterial = testMaterialNode(
      inputMaterialId,
      { x: position.x - 280, y: position.y },
      runtimeT('interaction', 'store.testNode.inputMaterial', '输入物质'),
      inputPort.id,
    );
    const outputMaterial = testMaterialNode(
      outputMaterialId,
      { x: position.x + 280, y: position.y },
      runtimeT('interaction', 'store.testNode.outputMaterial', '输出物质'),
      outputPort.id,
    );
    const processNode: AppNode = {
      id: processNodeId,
      type: 'process',
      position,
      data: {
        kind: 'process',
        processId: TEST_DRIVER_PROCESS_ID,
        recipeIds: [],
        testDriver: {
          schemaVersion: TEST_NODE_SCHEMA_VERSION,
          name: runtimeT('interaction', 'store.testNode.driverName', '测试驱动 {{number}}', {
            number: existingDrivers + 1,
          }),
          discrete: false,
          ports: [inputPort, outputPort],
        },
      },
    };
    set({
      nodes: [...get().nodes, processNode, inputMaterial, outputMaterial],
      edges: [
        ...get().edges,
        testPortFlowEdge(processNodeId, inputMaterial, inputPort),
        testPortFlowEdge(processNodeId, outputMaterial, outputPort),
      ],
    });
    get().solve();
    return processNodeId;
  },

  setTestMaterialName: (materialNodeId, name) => {
    const node = findNodeDeep(get().nodes, materialNodeId);
    if (node?.data.kind !== 'material') return;
    const data = node.data as MaterialNodeData;
    if (!data.testMaterial || !isTestMaterialId(data.materialId)) return;
    const nextName = normalizeTestNodeName(name, data.testMaterial.name);
    set({
      nodes: mapNodesDeep(get().nodes, (candidate) => {
        if (candidate.data.kind !== 'material') return candidate;
        const materialData = candidate.data as MaterialNodeData;
        if (materialData.materialId !== data.materialId || !materialData.testMaterial) return candidate;
        return {
          ...candidate,
          data: {
            ...materialData,
            testMaterial: {
              ...materialData.testMaterial,
              schemaVersion: TEST_NODE_SCHEMA_VERSION,
              name: nextName,
            },
          },
        };
      }),
    });
  },

  setTestDriverName: (processNodeId, name) => {
    set({
      nodes: mapNodesDeep(get().nodes, (node) => {
        if (node.id !== processNodeId || node.data.kind !== 'process') return node;
        const data = node.data as ProcessNodeData;
        if (!data.testDriver) return node;
        return {
          ...node,
          data: {
            ...data,
            testDriver: {
              ...data.testDriver,
              name: normalizeTestNodeName(name, data.testDriver.name),
            },
          },
        };
      }),
    });
  },

  setTestDriverDiscrete: (processNodeId, discrete) => {
    set({
      nodes: mapNodesDeep(get().nodes, (node) => {
        if (node.id !== processNodeId || node.data.kind !== 'process') return node;
        const data = node.data as ProcessNodeData;
        return data.testDriver
          ? { ...node, data: { ...data, testDriver: { ...data.testDriver, discrete } } }
          : node;
      }),
    });
    get().solve();
  },

  addTestDriverPort: (processNodeId, direction) => {
    const existingNode = findNodeDeep(get().nodes, processNodeId);
    if (existingNode?.data.kind !== 'process') return undefined;
    const existingConfig = (existingNode.data as ProcessNodeData).testDriver;
    if (!existingConfig || existingConfig.ports.length >= TEST_DRIVER_MAX_PORTS) return undefined;
    const portId = nextId('testport');
    const materialNodeId = nextId('mat');
    const { nodes, edges } = get();
    const updated = updateGraphContainingNode(nodes, edges, processNodeId, ({ nodes: graphNodes, edges: graphEdges }) => {
      const processNode = graphNodes.find((node) => node.id === processNodeId);
      if (processNode?.data.kind !== 'process') return { nodes: graphNodes, edges: graphEdges };
      const data = processNode.data as ProcessNodeData;
      if (!data.testDriver || data.testDriver.ports.length >= TEST_DRIVER_MAX_PORTS) return { nodes: graphNodes, edges: graphEdges };
      const sameDirectionCount = data.testDriver.ports.filter((port) => port.direction === direction).length;
      const port = { id: portId, direction, amount: 1 };
      const materialNode = testMaterialNode(
        materialNodeId,
        {
          x: processNode.position.x + (direction === 'input' ? -280 : 280),
          y: processNode.position.y + (sameDirectionCount + 1) * 92,
        },
        direction === 'input'
          ? runtimeT('interaction', 'store.testNode.inputMaterialNumbered', '输入物质 {{number}}', {
            number: sameDirectionCount + 1,
          })
          : runtimeT('interaction', 'store.testNode.outputMaterialNumbered', '输出物质 {{number}}', {
            number: sameDirectionCount + 1,
          }),
        portId,
      );
      const nextProcessNode: AppNode = {
        ...processNode,
        data: {
          ...data,
          testDriver: { ...data.testDriver, ports: [...data.testDriver.ports, port] },
        },
      };
      return {
        nodes: [...graphNodes.map((node) => node.id === processNodeId ? nextProcessNode : node), materialNode],
        edges: [...graphEdges, testPortFlowEdge(processNodeId, materialNode, port)],
      };
    }, true);
    if (!updated.updated) return undefined;
    set({ nodes: updated.graph.nodes, edges: updated.graph.edges });
    get().solve();
    return portId;
  },

  setTestDriverPortAmount: (processNodeId, portId, amount) => {
    if (!isValidTestDriverAmount(amount)) return;
    const { nodes, edges } = get();
    const updated = updateGraphContainingNode(nodes, edges, processNodeId, ({ nodes: graphNodes, edges: graphEdges }) => {
      const processNode = graphNodes.find((node) => node.id === processNodeId);
      if (processNode?.data.kind !== 'process') return { nodes: graphNodes, edges: graphEdges };
      const data = processNode.data as ProcessNodeData;
      if (!data.testDriver?.ports.some((port) => port.id === portId)) return { nodes: graphNodes, edges: graphEdges };
      const nextNodes = graphNodes.map((node) => node.id === processNodeId ? {
        ...node,
        data: {
          ...data,
          testDriver: {
            ...data.testDriver!,
            ports: data.testDriver!.ports.map((port) => port.id === portId ? { ...port, amount } : port),
          },
        },
      } : node);
      const nextEdges = graphEdges.map((edge) => {
        if ((edge.data as Partial<TestPortEdgeData> | undefined)?.testPort?.id !== portId
          || (edge.source !== processNodeId && edge.target !== processNodeId)) return edge;
        const materialNodeId = edge.target === processNodeId ? edge.source : edge.target;
        const materialNode = graphNodes.find((node) => node.id === materialNodeId && node.data.kind === 'material');
        if (!materialNode || materialNode.data.kind !== 'material') return edge;
        const materialId = (materialNode.data as MaterialNodeData).materialId;
        const rate = flowToGs(materialId, amount);
        return {
          ...edge,
          data: {
            ...(edge.data as object),
            rate,
            continuous: true,
            label: flowLabel(materialId, rate, ' · 每份驱动'),
          },
        };
      });
      return { nodes: nextNodes, edges: nextEdges };
    });
    if (!updated.updated) return;
    set({ nodes: updated.graph.nodes, edges: updated.graph.edges });
    get().solve();
  },

  setTestDriverPortMaterial: (processNodeId, portId, materialNodeId) => {
    const { nodes, edges } = get();
    const updated = updateGraphContainingNode(nodes, edges, processNodeId, ({ nodes: graphNodes, edges: graphEdges }) => {
      const processNode = graphNodes.find((node) => node.id === processNodeId);
      const materialNode = graphNodes.find((node) => node.id === materialNodeId);
      if (processNode?.data.kind !== 'process' || materialNode?.data.kind !== 'material') return { nodes: graphNodes, edges: graphEdges };
      const data = processNode.data as ProcessNodeData;
      const port = data.testDriver?.ports.find((candidate) => candidate.id === portId);
      if (!port) return { nodes: graphNodes, edges: graphEdges };
      const edge = graphEdges.find((candidate) => (
        (candidate.data as Partial<TestPortEdgeData> | undefined)?.testPort?.id === portId
        && (candidate.source === processNodeId || candidate.target === processNodeId)
      ));
      if (!edge) return { nodes: graphNodes, edges: graphEdges };
      const oldMaterialNodeId = edge.target === processNodeId ? edge.source : edge.target;
      const materialId = (materialNode.data as MaterialNodeData).materialId;
      const rate = flowToGs(materialId, port.amount);
      const nextEdge: Edge = {
        ...edge,
        source: port.direction === 'input' ? materialNodeId : processNodeId,
        target: port.direction === 'input' ? processNodeId : materialNodeId,
        data: {
          ...(edge.data as object),
          rate,
          continuous: true,
          label: flowLabel(materialId, rate, ' · 每份驱动'),
        },
      };
      const nextEdges = graphEdges.map((candidate) => candidate.id === edge.id ? nextEdge : candidate);
      const nextNodes = removeUnusedAutoTestMaterial(graphNodes, nextEdges, oldMaterialNodeId, portId);
      return { nodes: nextNodes, edges: nextEdges };
    });
    if (!updated.updated) return;
    set({ nodes: updated.graph.nodes, edges: updated.graph.edges });
    get().solve();
  },

  removeTestDriverPort: (processNodeId, portId) => {
    const { nodes, edges } = get();
    const updated = updateGraphContainingNode(nodes, edges, processNodeId, ({ nodes: graphNodes, edges: graphEdges }) => {
      const processNode = graphNodes.find((node) => node.id === processNodeId);
      if (processNode?.data.kind !== 'process') return { nodes: graphNodes, edges: graphEdges };
      const data = processNode.data as ProcessNodeData;
      if (!data.testDriver?.ports.some((port) => port.id === portId)) return { nodes: graphNodes, edges: graphEdges };
      const edge = graphEdges.find((candidate) => (
        (candidate.data as Partial<TestPortEdgeData> | undefined)?.testPort?.id === portId
        && (candidate.source === processNodeId || candidate.target === processNodeId)
      ));
      const materialNodeId = edge ? (edge.target === processNodeId ? edge.source : edge.target) : undefined;
      const nextEdges = graphEdges.filter((candidate) => candidate.id !== edge?.id);
      let nextNodes = graphNodes.map((node) => node.id === processNodeId ? {
        ...node,
        data: {
          ...data,
          testDriver: {
            ...data.testDriver!,
            ports: data.testDriver!.ports.filter((port) => port.id !== portId),
          },
        },
      } : node);
      if (materialNodeId) nextNodes = removeUnusedAutoTestMaterial(nextNodes, nextEdges, materialNodeId, portId);
      return { nodes: nextNodes, edges: nextEdges };
    });
    if (!updated.updated) return;
    set({ nodes: updated.graph.nodes, edges: updated.graph.edges });
    get().solve();
  },

  addSystemTemplate: (templateId, position) => atomicSystemEdit(() => {
    const systemTemplate = SYSTEM_TEMPLATES.find((template) => template.id === templateId);
    if (!systemTemplate) return undefined;
    const beforePlacement = {
      nodes: get().nodes,
      edges: get().edges,
      inspectedEdge: get().inspectedEdge,
      notice: get().notice,
    };
    let committed = false;
    get().beginHistoryBatch();
    try {
    const beforeIds = new Set(beforePlacement.nodes.map((n) => n.id));
    // 系统模板必须在隔离图中完成组装。若直接复用根画布的 addProcessNode/
    // reconcilePorts，Water、Steam、Heat 等同名物质会优先复用已有节点，
    // 随后的 foldSelection 就会把用户原图误接进系统，甚至触发自动定位。
    // 先清空图只构建模板，折叠完成后再把这个完整黑盒一次性追加回根画布。
    set({ nodes: [], edges: [], inspectedEdge: null });
    const commitIsolatedPlacement = () => {
      const isolatedNodes = get().nodes;
      const isolatedEdges = get().edges;
      set({
        nodes: [...mapNodesDeep(beforePlacement.nodes, (node) => ({ ...node, selected: false })), ...isolatedNodes],
        edges: [...beforePlacement.edges.map((edge) => ({ ...edge, selected: false })), ...isolatedEdges],
        inspectedEdge: null,
      });
      get().solve();
    };
    const edgeBy = (procId: string, materialId: string, dir: 'in' | 'out') => get().edges.find((e) => (
      dir === 'in'
        ? e.target === procId && materialIdOfNode(get().nodes, e.source) === materialId
        : e.source === procId && materialIdOfNode(get().nodes, e.target) === materialId
    ));
    const mergeTemplateInternal = (targetId: string | undefined, sourceId: string | undefined) => {
      if (!targetId || !sourceId || targetId === sourceId) return;
      const cur = mergeMaterialPair(get().nodes, get().edges, targetId, sourceId);
      set({ nodes: cur.nodes, edges: cur.edges });
      get().solve();
    };
    const preserveTemplateBoundaryDirection = (materialNodeId: string, direction: 'input' | 'output') => {
      set({
        nodes: get().nodes.map((node) => (
          node.id === materialNodeId && node.data.kind === 'material'
            ? {
                ...node,
                data: { ...(node.data as MaterialNodeData), foldPortDirection: direction },
              }
            : node
        )),
      });
    };
    const templatePos = (x: number, y: number): XYPosition => ({ x: position.x + x, y: position.y + y });

    if (templateId === 'steam-turbine-self-cooling') {
      const turbineCfg: SteamTurbineNodeConfig = { steamTempC: 125, openInlets: 5 };
      const turbineId = get().addProcessNode('b:SteamTurbine2#thermal', position);
      if (!turbineId) return undefined;
      get().setSteamTurbineConfig(turbineId, turbineCfg);
      const turbineSteam = edgeBy(turbineId, 'Steam', 'in')?.source;
      const turbineWater = edgeBy(turbineId, 'Water', 'out')?.target;
      const turbineWasteHeat = edgeBy(turbineId, 'Heat', 'out')?.target;
      if (!turbineSteam || !turbineWater || !turbineWasteHeat) return undefined;

      const phaseId = get().addBareDriver(turbineWater, 't:Water>Steam', 'dest');
      if (!phaseId) return undefined;
      get().addRecipeToProcess(phaseId, 't:Water>Steam');
      get().setTransitionConfig(phaseId, {
        fromC: STEAM_TURBINE.outputWaterTempC,
        phaseC: turbineCfg.steamTempC,
        heatMode: 'normal',
      });
      const phaseHeat = edgeBy(phaseId, 'Heat', 'in')?.source;
      const phaseSteam = edgeBy(phaseId, 'Steam', 'out')?.target;
      if (!phaseHeat || !phaseSteam) return undefined;
      mergeTemplateInternal(turbineSteam, phaseSteam);
      mergeTemplateInternal(phaseHeat, turbineWasteHeat);
      preserveTemplateBoundaryDirection(phaseHeat, 'input');

      const internalPositions = new Map<string, XYPosition>([
        [turbineId, templatePos(0, 0)],
        [turbineSteam, templatePos(377, -200)],
        [turbineWater, templatePos(366, 26)],
        [phaseId, templatePos(560, 25)],
        [phaseHeat, templatePos(377, 263)],
      ]);
      set({
        nodes: get().nodes.map((node) => {
          const nextPosition = internalPositions.get(node.id);
          return nextPosition ? { ...node, position: nextPosition } : node;
        }),
      });

      const systemIds = new Set(get().nodes.filter((node) => !beforeIds.has(node.id)).map((node) => node.id));
      set({
        nodes: get().nodes.map((node) => ({ ...node, selected: systemIds.has(node.id) })),
        edges: get().edges.map((edge) => ({ ...edge, selected: false })),
      });
      const groupId = get().foldSelection(systemTemplate.name);
      if (!groupId) return undefined;

      const groupPos = { x: position.x + 80, y: position.y + 40 };
      const inputPos = { x: groupPos.x - 220, y: groupPos.y + 8 };
      set({
        nodes: get().nodes.map((node) => (
          node.id === groupId ? { ...node, position: groupPos }
            : node.id === phaseHeat ? { ...node, position: inputPos }
              : node
        )),
      });
      set({
        nodes: get().nodes.map((node) => (
          node.id === groupId && node.data.kind === 'group'
            ? { ...node, data: withBuiltinSystemOrigin(node.data as FoldNodeData, templateId) }
            : node
        )),
      });
      commitIsolatedPlacement();
      committed = true;
      return groupId;
    }

    const turbineCfg: SteamTurbineNodeConfig = { steamTempC: 200, openInlets: 5 };

    const turbineId = get().addProcessNode('b:SteamTurbine2#thermal', position);
    if (!turbineId) return undefined;
    get().setSteamTurbineConfig(turbineId, turbineCfg);
    const turbineSteam = edgeBy(turbineId, 'Steam', 'in')?.source;
    const turbineWater = edgeBy(turbineId, 'Water', 'out')?.target;
    const turbineWasteHeat = edgeBy(turbineId, 'Heat', 'out')?.target;
    if (!turbineSteam || !turbineWater || !turbineWasteHeat) return undefined;

    const phaseId = get().addBareDriver(turbineWater, 't:Water>Steam', 'dest');
    if (!phaseId) return undefined;
    get().addRecipeToProcess(phaseId, 't:Water>Steam');
    get().setTransitionConfig(phaseId, {
      fromC: STEAM_TURBINE.outputWaterTempC,
      phaseC: turbineCfg.steamTempC,
      heatMode: 'normal',
    });
    const phaseHeat = edgeBy(phaseId, 'Heat', 'in')?.source;
    const phaseSteam = edgeBy(phaseId, 'Steam', 'out')?.target;
    if (!phaseHeat || !phaseSteam) return undefined;
    mergeTemplateInternal(turbineSteam, phaseSteam);

    const aquatunerId = get().addProcessNode('b:LiquidConditioner#heatTransfer', {
      x: position.x + 360,
      y: position.y + 170,
    });
    if (!aquatunerId) return undefined;
    get().setHeatTransferConfig(aquatunerId, {
      coolantId: 'Water',
      flowKgS: 10,
    });
    const aquatunerColdHeat = edgeBy(aquatunerId, 'Heat', 'in')?.source;
    const aquatunerHotHeat = edgeBy(aquatunerId, 'Heat', 'out')?.target;
    mergeTemplateInternal(turbineWasteHeat, aquatunerColdHeat);
    mergeTemplateInternal(phaseHeat, aquatunerHotHeat);

    preserveTemplateBoundaryDirection(phaseHeat, 'input');
    const internalPositions = new Map<string, XYPosition>([
      [turbineId, templatePos(0, 0)],
      [turbineSteam, templatePos(337.948, -189.968)],
      [turbineWater, templatePos(307.652, 8.416)],
      [turbineWasteHeat, templatePos(147.473, 137.007)],
      [phaseId, templatePos(582.855, 78.6)],
      [phaseHeat, templatePos(509.628, 149.067)],
      [aquatunerId, templatePos(257.055, 216.52)],
    ]);
    set({
      nodes: get().nodes.map((n) => {
        const nextPosition = internalPositions.get(n.id);
        return nextPosition ? { ...n, position: nextPosition } : n;
      }),
    });

    const systemIds = new Set(get().nodes.filter((n) => !beforeIds.has(n.id)).map((n) => n.id));
    set({
      nodes: get().nodes.map((n) => ({ ...n, selected: systemIds.has(n.id) })),
      edges: get().edges.map((e) => ({ ...e, selected: false })),
    });
    const groupId = get().foldSelection(systemTemplate.name);
    if (!groupId) return undefined;

    // 系统模板是明确的黑盒：左侧输入热量；电力由内部建筑元数据汇总，不再作为图端口。
    // 通用折叠会按内部几何中心保留边界节点；这里把系统端口重新排成稳定的 I/O 形态。
    const groupPos = { x: position.x + 80, y: position.y + 40 };
    const inputPos = { x: groupPos.x - 220, y: groupPos.y + 8 };
    set({
      nodes: get().nodes.map((n) => (
        n.id === groupId ? { ...n, position: groupPos }
          : n.id === phaseHeat ? { ...n, position: inputPos }
            : n
      )),
    });
    set({
      nodes: get().nodes.map((node) => (
        node.id === groupId && node.data.kind === 'group'
          ? { ...node, data: withBuiltinSystemOrigin(node.data as FoldNodeData, templateId) }
          : node
      )),
    });
    commitIsolatedPlacement();
    committed = true;
    return groupId;
    } finally {
      if (!committed) {
        set({
          nodes: beforePlacement.nodes,
          edges: beforePlacement.edges,
          inspectedEdge: beforePlacement.inspectedEdge,
          notice: get().notice ?? beforePlacement.notice,
        });
        get().solve();
      }
      get().endHistoryBatch();
    }
  }),

  addBuiltinSystemForMaterial: (templateId, materialNodeId, side, publicPortIndex) => atomicSystemEdit(() => {
    const before = get();
    const anchor = before.nodes.find((node) => node.id === materialNodeId && node.data.kind === 'material' && !node.hidden);
    const template = SYSTEM_TEMPLATES.find((candidate) => candidate.id === templateId);
    if (!anchor || anchor.data.kind !== 'material') {
      set({ notice: runtimeT('interaction', 'store.system.visibleMaterialOnly', '只能把系统连接到当前画布直接可见的物质节点') });
      return undefined;
    }
    if (!template) {
      set({ notice: runtimeT('interaction', 'store.system.builtinMissing', '这个内置系统已不存在') });
      return undefined;
    }
    const anchorData = anchor.data as MaterialNodeData;
    const direction = side === 'source' ? 'output' : 'input';
    const matchingPublicPorts = template.publicPorts.flatMap((port, index) => (
      matchesSystemPublicPort(port, anchorData.materialId, anchorData.itemMaterial, direction)
        ? [{ port, index }]
        : []
    ));
    if (matchingPublicPorts.length === 0) {
      set({ notice: runtimeT('interaction', 'store.system.noPublicPort', '「{{name}}」没有公开的{{material}}{{direction}}端口', {
        name: builtinSystemDefaultName(template, activeLocale()),
        material: nameOf(anchorData.materialId),
        direction: runtimeT('interaction', direction === 'input' ? 'store.input' : 'store.output', direction === 'input' ? '输入' : '输出'),
      }) });
      return undefined;
    }
    const selectedPublicPort = publicPortIndex == null
      ? (matchingPublicPorts.length === 1 ? matchingPublicPorts[0] : undefined)
      : matchingPublicPorts.find((candidate) => candidate.index === publicPortIndex);
    if (!selectedPublicPort) {
      set({ notice: publicPortIndex == null
        ? runtimeT('interaction', 'store.system.ambiguousPublicPort', '「{{name}}」有多个符合的{{material}}{{direction}}端口，请重新选择具体端口', {
            name: builtinSystemDefaultName(template, activeLocale()),
            material: nameOf(anchorData.materialId),
            direction: runtimeT('interaction', direction === 'input' ? 'store.input' : 'store.output', direction === 'input' ? '输入' : '输出'),
          })
        : runtimeT('interaction', 'store.system.publicPortChanged', '系统公开端口已变化，请重新打开物质面板') });
      return undefined;
    }
    const publicPort = selectedPublicPort.port;
    const anchorTemperatureC = materialStateTemperature(
      before.nodes,
      before.edges,
      materialNodeId,
      anchorData.materialId,
    );
    if (
      publicPort.temperatureC != null
      && anchorTemperatureC != null
      && Math.abs(publicPort.temperatureC - anchorTemperatureC) > 0.05
    ) {
      set({
        notice: runtimeT('interaction', 'store.system.temperatureMismatch', '系统端口为 {{portTemperature}}°C，当前{{material}}为 {{materialTemperature}}°C，温度不同，不能连接', {
          portTemperature: Math.round(publicPort.temperatureC * 10) / 10,
          material: nameOf(anchorData.materialId),
          materialTemperature: Math.round(anchorTemperatureC * 10) / 10,
        }),
      });
      return undefined;
    }

    const groupPosition = {
      x: anchor.position.x + (side === 'source' ? -340 : 340),
      y: anchor.position.y,
    };
    const beforeNodes = before.nodes;
    const beforeEdges = before.edges;
    const beforeInspectedEdge = before.inspectedEdge;
    get().beginHistoryBatch();
    try {
      const groupId = get().addSystemTemplate(templateId, groupPosition);
      const placedGroup = groupId
        ? get().nodes.find((node) => node.id === groupId && node.data.kind === 'group')
        : undefined;
      const boundaryIds = placedGroup?.data.kind === 'group'
        ? new Set((placedGroup.data as FoldNodeData).subgraph.boundaryNodeIds)
        : new Set<string>();
      const selectedMatchingPortIndex = matchingPublicPorts.findIndex((candidate) => (
        candidate.index === selectedPublicPort.index
      ));
      const placedBoundaryById = new Map(get().nodes.flatMap((node) => (
        boundaryIds.has(node.id) && node.data.kind === 'material' ? [[node.id, node] as const] : []
      )));
      // 内置模板的公开端口声明顺序与折叠边界顺序共同构成稳定身份。
      // 即使未来内置系统出现两个同物质、同方向端口，也不会回退到第一个。
      const placedBoundary = (placedGroup?.data.kind === 'group'
        ? (placedGroup.data as FoldNodeData).subgraph.boundaryNodeIds
          .map((boundaryId) => placedBoundaryById.get(boundaryId))
          .filter((node): node is AppNode => !!node)
        : [])
        .filter((node) => {
        if (!boundaryIds.has(node.id) || node.data.kind !== 'material') return false;
        const data = node.data as MaterialNodeData;
        if (itemMaterialIdentityKey(data.materialId, data.itemMaterial)
          !== itemMaterialIdentityKey(publicPort.materialId, publicPort.itemMaterial)) return false;
        return get().edges.some((edge) => (
          !!(edge.data as { fold?: boolean } | undefined)?.fold
          && (direction === 'input'
            ? edge.source === node.id && edge.target === groupId
            : edge.source === groupId && edge.target === node.id)
        ));
        })[selectedMatchingPortIndex];
      if (!groupId || !placedGroup || !placedBoundary) {
        const reason = get().notice ?? '内置系统放置失败';
        set({ nodes: beforeNodes, edges: beforeEdges, inspectedEdge: beforeInspectedEdge, notice: reason });
        get().solve();
        set({ notice: reason });
        return undefined;
      }

      const placedBoundaryId = placedBoundary.id;
      const withPublicPortTemperature = (data: AppNodeData): AppNodeData => (
        data.kind !== 'material' || publicPort.temperatureC == null || (data as MaterialNodeData).temperature
          ? data
          : {
              ...(data as MaterialNodeData),
              temperature: { mode: 'default', valueC: publicPort.temperatureC, defaultSource: 'producer' },
            }
      );
      set({
        nodes: get().nodes.map((node) => {
          if (node.id === placedBoundaryId && node.data.kind === 'material') {
            return {
              ...node,
              position: { ...anchor.position },
              data: withPublicPortTemperature(node.data),
            };
          }
          if (node.id === groupId && node.data.kind === 'group') {
            const data = node.data as FoldNodeData;
            return {
              ...node,
              position: groupPosition,
              data: {
                ...data,
                subgraph: {
                  ...data.subgraph,
                  nodes: data.subgraph.nodes.map((child) => (
                    child.id === placedBoundaryId
                      ? { ...child, position: { ...anchor.position }, data: withPublicPortTemperature(child.data) }
                      : child
                  )),
                },
              } as FoldNodeData,
            };
          }
          return node;
        }),
      });
      const attachmentTemperatureState = mergeTemperatureState(
        get().nodes,
        get().edges,
        materialNodeId,
        placedBoundaryId,
        anchorData.materialId,
      );
      const attached = attachSystemBoundaryToAnchor(
        get().nodes,
        get().edges,
        materialNodeId,
        placedBoundaryId,
      );
      if (attached) {
        set(attached);
        get().solve();
      } else {
        set({ notice: attachmentTemperatureState === 'compatible'
          ? runtimeT('interaction', 'store.system.incompatibleState', '系统端口与当前物质状态不兼容，未添加系统')
          : temperatureMergeFailureNotice('system', attachmentTemperatureState) });
      }
      const after = get();
      const survivingBoundaryId = after.nodes.some((node) => node.id === placedBoundaryId)
        ? placedBoundaryId
        : after.nodes.some((node) => node.id === materialNodeId)
          ? materialNodeId
          : undefined;
      const freshGroup = after.nodes.find((node) => node.id === groupId && node.data.kind === 'group');
      const foldEdgeConnected = !!survivingBoundaryId && after.edges.some((edge) => (
        !!(edge.data as { fold?: boolean } | undefined)?.fold
        && (direction === 'input'
          ? edge.source === survivingBoundaryId && edge.target === groupId
          : edge.source === groupId && edge.target === survivingBoundaryId)
      ));
      const connected = !!survivingBoundaryId
        && freshGroup?.data.kind === 'group'
        && (freshGroup.data as FoldNodeData).subgraph.boundaryNodeIds.includes(survivingBoundaryId)
        && foldEdgeConnected
        && !after.nodes.some((node) => node.id === materialNodeId && materialNodeId !== survivingBoundaryId)
        && !after.nodes.some((node) => node.id === placedBoundaryId && placedBoundaryId !== survivingBoundaryId);
      if (!connected) {
        const reason = after.notice ?? '系统端口与当前物质状态不兼容，未添加系统';
        set({ nodes: beforeNodes, edges: beforeEdges, inspectedEdge: beforeInspectedEdge, notice: reason });
        get().solve();
        set({ notice: reason });
        return undefined;
      }
      // 连接物质节点会调整公开端口的位置和温度；它属于内置模板的放置适配，
      // 不应被误判为用户修改，因此在连接完成后重新记录初始指纹。
      set({
        nodes: get().nodes.map((node) => (
          node.id === groupId && node.data.kind === 'group'
            ? { ...node, data: withBuiltinSystemOrigin(node.data as FoldNodeData, templateId) }
            : node
        )),
      });
      set({ notice: runtimeT('interaction', 'store.system.addedAndConnected', '已添加「{{name}}」并连接{{material}}', { name: builtinSystemDefaultName(template, activeLocale()), material: nameOf(anchorData.materialId) }) });
      return groupId;
    } finally {
      get().endHistoryBatch();
    }
  }),

  saveFoldAsUserSystem: (groupId, groupPath = []) => {
    const state = get();
    const containingSubgraph = groupPath.length > 0
      ? foldSubgraphAtPath(state.nodes, groupPath)
      : undefined;
    const containingGraph: GraphBundle | undefined = groupPath.length === 0
      ? { nodes: state.nodes, edges: state.edges }
      : containingSubgraph
        ? { nodes: containingSubgraph.nodes as AppNode[], edges: containingSubgraph.edges }
        : undefined;
    if (!containingGraph) {
      set({ notice: runtimeT('interaction', 'store.system.groupMissing', '找不到要保存的折叠系统') });
      return undefined;
    }
    const group = containingGraph.nodes.find((node) => node.id === groupId && node.data.kind === 'group');
    if (!group || group.data.kind !== 'group') {
      set({ notice: runtimeT('interaction', 'store.system.groupMissing', '找不到要保存的折叠系统') });
      return undefined;
    }
    const data = group.data as FoldNodeData;
    const legacyBuiltin = !data.systemOrigin
      && !!builtinSystemTemplateForDefaultName(data.name);
    const pristineBuiltin = data.systemOrigin?.source === 'builtin'
      ? foldSystemContentRevision(data) === data.systemOrigin.baselineRevision
      : legacyBuiltin;
    if (pristineBuiltin) {
      set({ notice: runtimeT('interaction', 'store.system.editBuiltinBeforeSave', '系统内置节点需要修改后才能保存为自定义系统') });
      return undefined;
    }
    const name = data.name.trim() || '自定义系统';
    const normalizedName = name.toLocaleLowerCase('zh-CN');
    const nameExists = [
      ...SYSTEM_TEMPLATES.flatMap(builtinSystemDefaultNames),
      ...state.userSystemTemplates.map((template) => template.name),
    ].some((candidate) => candidate.trim().toLocaleLowerCase('zh-CN') === normalizedName);
    if (nameExists) {
      const noticeName = data.systemOrigin?.source === 'builtin'
        ? localizedSystemNodeName(data, activeLocale())
        : name;
      set({ notice: runtimeT('interaction', 'store.system.duplicateName', '保存失败：系统名称「{{name}}」已存在，请先修改名称', { name: noticeName }) });
      return undefined;
    }
    const randomId = globalThis.crypto?.randomUUID?.()
      ?? `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
    const template = snapshotUserSystem(
      containingGraph,
      groupId,
      { id: `user-system-${randomId}`, name, createdAt: Date.now() },
    );
    if (!template) {
      set({ notice: runtimeT('interaction', 'store.system.incompleteBoundary', '保存失败：折叠图的边界端口不完整') });
      return undefined;
    }
    set({
      userSystemTemplates: [...state.userSystemTemplates, template],
      notice: runtimeT('interaction', 'store.system.saved', '已将「{{name}}」保存到系统库', { name }),
    });
    return template.id;
  },

  addUserSystemTemplate: (templateId, position) => atomicSystemEdit(() => {
    const template = get().userSystemTemplates.find((candidate) => candidate.id === templateId);
    if (!template) {
      set({ notice: runtimeT('interaction', 'store.system.customMissing', '这个自定义系统已不存在') });
      return undefined;
    }
    try {
      const placed = instantiateUserSystem(template, position, nextId, {
        freshTemperatureVariableId: nextTemperatureVariableId,
        unavailableTemperatureVariableNames: temperatureVariablesOf(get().nodes).map((variable) => variable.name),
      });
      if (!placed) {
        set({ notice: runtimeT('interaction', 'store.system.customInvalid', '自定义系统数据无效，无法放置') });
        return undefined;
      }
      // 模板可能在当前画布之外保存了更高的温度编辑版本；先顶高计数器，
      // 避免实例放置后的第一次温度修改被旧 editedAt 误判为更早的输入。
      bumpIdCounterFrom(placed.nodes as AppNode[], placed.edges);
      set({
        nodes: [
          ...mapNodesDeep(get().nodes, (node) => (node.selected ? { ...node, selected: false } : node)),
          ...(placed.nodes as AppNode[]),
        ],
        edges: [
          ...get().edges.map((edge) => (edge.selected ? { ...edge, selected: false } : edge)),
          ...placed.edges,
        ],
        inspectedEdge: null,
      });
      get().solve();
      return placed.groupId;
    } catch (err) {
      console.error('[user-system] 放置失败:', err);
      set({ notice: runtimeT('interaction', 'store.system.customInvalid', '自定义系统数据无效，无法放置') });
      return undefined;
    }
  }),

  addUserSystemForMaterial: (templateId, materialNodeId, side, boundaryNodeId) => atomicSystemEdit(() => {
    const before = get();
    const anchor = before.nodes.find((node) => node.id === materialNodeId && node.data.kind === 'material' && !node.hidden);
    const template = before.userSystemTemplates.find((candidate) => candidate.id === templateId);
    if (!anchor || anchor.data.kind !== 'material') {
      set({ notice: runtimeT('interaction', 'store.system.visibleMaterialOnly', '只能把系统连接到当前画布直接可见的物质节点') });
      return undefined;
    }
    if (!template) {
      set({ notice: runtimeT('interaction', 'store.system.customMissing', '这个自定义系统已不存在') });
      return undefined;
    }
    const materialId = (anchor.data as MaterialNodeData).materialId;
    const direction = side === 'source' ? 'output' : 'input';
    const anchorIdentity = itemMaterialIdentityKey(materialId, (anchor.data as MaterialNodeData).itemMaterial);
    const matchingPublicPorts = template.publicPorts.filter((port) => (
      itemMaterialIdentityKey(port.materialId, port.itemMaterial) === anchorIdentity && port.direction === direction
    ));
    if (matchingPublicPorts.length === 0) {
      set({ notice: runtimeT('interaction', 'store.system.noPublicPort', '「{{name}}」没有公开的{{material}}{{direction}}端口', {
        name: template.name,
        material: nameOf(materialId),
        direction: runtimeT('interaction', direction === 'input' ? 'store.input' : 'store.output', direction === 'input' ? '输入' : '输出'),
      }) });
      return undefined;
    }
    const publicPort = boundaryNodeId == null
      ? (matchingPublicPorts.length === 1 ? matchingPublicPorts[0] : undefined)
      : matchingPublicPorts.find((port) => port.boundaryNodeId === boundaryNodeId);
    if (!publicPort) {
      set({ notice: boundaryNodeId == null
        ? runtimeT('interaction', 'store.system.ambiguousPublicPort', '「{{name}}」有多个符合的{{material}}{{direction}}端口，请重新选择具体端口', {
            name: template.name,
            material: nameOf(materialId),
            direction: runtimeT('interaction', direction === 'input' ? 'store.input' : 'store.output', direction === 'input' ? '输入' : '输出'),
          })
        : runtimeT('interaction', 'store.system.publicPortChanged', '系统公开端口已变化，请重新打开物质面板') });
      return undefined;
    }
    const sourceGroup = template.graph.nodes.find((node) => node.id === template.groupId && node.data.kind === 'group');
    const sourceBoundary = template.graph.nodes.find((node) => (
      node.id === publicPort.boundaryNodeId && node.data.kind === 'material'
    ));
    if (!sourceGroup || !sourceBoundary || sourceGroup.data.kind !== 'group') {
      set({ notice: runtimeT('interaction', 'store.system.invalidPublicPort', '自定义系统的公开端口数据无效') });
      return undefined;
    }
    const sourceBoundaryIndex = (sourceGroup.data as FoldNodeData).subgraph.boundaryNodeIds.indexOf(publicPort.boundaryNodeId);
    if (sourceBoundaryIndex < 0) {
      set({ notice: runtimeT('interaction', 'store.system.invalidPublicPort', '自定义系统的公开端口数据无效') });
      return undefined;
    }
    const anchorTemperatureC = materialStateTemperature(before.nodes, before.edges, materialNodeId, materialId);
    if (
      publicPort.temperatureC != null
      && anchorTemperatureC != null
      && Math.abs(publicPort.temperatureC - anchorTemperatureC) > 0.05
    ) {
      set({
        notice: runtimeT('interaction', 'store.system.temperatureMismatch', '系统端口为 {{portTemperature}}°C，当前{{material}}为 {{materialTemperature}}°C，温度不同，不能连接', {
          portTemperature: Math.round(publicPort.temperatureC * 10) / 10,
          material: nameOf(materialId),
          materialTemperature: Math.round(anchorTemperatureC * 10) / 10,
        }),
      });
      return undefined;
    }

    // 系统按来源/去处放到锚点左/右；放置后再把被选中的公开端口移到锚点，
    // 既避免与已有同模板卡片重叠，也保证合并时当前物质视觉位置不跳动。
    const groupPosition = {
      x: anchor.position.x + (side === 'source' ? -340 : 340),
      y: anchor.position.y,
    };
    const beforeNodes = before.nodes;
    const beforeEdges = before.edges;
    const beforeInspectedEdge = before.inspectedEdge;
    get().beginHistoryBatch();
    try {
      const groupId = get().addUserSystemTemplate(templateId, groupPosition);
      const placedGroup = groupId
        ? get().nodes.find((node) => node.id === groupId && node.data.kind === 'group')
        : undefined;
      const placedBoundaryId = placedGroup?.data.kind === 'group'
        ? (placedGroup.data as FoldNodeData).subgraph.boundaryNodeIds[sourceBoundaryIndex]
        : undefined;
      if (!groupId || !placedGroup || !placedBoundaryId) {
        const reason = get().notice ?? '自定义系统放置失败';
        set({ nodes: beforeNodes, edges: beforeEdges, inspectedEdge: beforeInspectedEdge, notice: reason });
        get().solve();
        set({ notice: reason });
        return undefined;
      }

      // 独立放置系统时，同名变量会自动加后缀以隔离不同实例；但“连接到现有物质”
      // 是用户明确要求合并。若模板公开边界与锚点原本同名，就把实例内整组变量
      // 重新绑定到锚点关系，避免先被改成 x (2) 后又因名字不同而拒绝连接。
      const anchorTemperature = (anchor.data as MaterialNodeData).temperature;
      const sourceBoundaryTemperature = (sourceBoundary.data as MaterialNodeData).temperature;
      const placedBoundary = findNodeDeep(get().nodes, placedBoundaryId);
      const placedBoundaryTemperature = placedBoundary?.data.kind === 'material'
        ? (placedBoundary.data as MaterialNodeData).temperature
        : undefined;
      if (validTemperatureVariableRef(anchorTemperature)
        && validTemperatureVariableRef(sourceBoundaryTemperature)
        && validTemperatureVariableRef(placedBoundaryTemperature)
        && normalizeTemperatureVariableName(anchorTemperature.variableName)
          === normalizeTemperatureVariableName(sourceBoundaryTemperature.variableName)) {
        const placedVariableId = placedBoundaryTemperature.variableId;
        set({
          nodes: mapNodesDeep(get().nodes, (node) => {
            if (node.data.kind !== 'material') return node;
            const data = node.data as MaterialNodeData;
            if (!validTemperatureVariableRef(data.temperature)
              || data.temperature.variableId !== placedVariableId) return node;
            return {
              ...node,
              data: {
                ...data,
                temperature: {
                  ...data.temperature,
                  variableId: anchorTemperature.variableId,
                  variableName: normalizeTemperatureVariableName(anchorTemperature.variableName),
                },
              },
            };
          }),
        });
      }

      const withPublicPortTemperature = (data: AppNodeData): AppNodeData => (
        data.kind !== 'material' || publicPort.temperatureC == null || (data as MaterialNodeData).temperature
          ? data
          : {
              ...(data as MaterialNodeData),
              temperature: { mode: 'default', valueC: publicPort.temperatureC, defaultSource: 'producer' },
            }
      );
      set({
        nodes: get().nodes.map((node) => {
          if (node.id === placedBoundaryId && node.data.kind === 'material') {
            return {
              ...node,
              position: { ...anchor.position },
              data: withPublicPortTemperature(node.data),
            };
          }
          if (node.id === groupId && node.data.kind === 'group') {
            const data = node.data as FoldNodeData;
            return {
              ...node,
              data: {
                ...data,
                subgraph: {
                  ...data.subgraph,
                  nodes: data.subgraph.nodes.map((child) => (
                    child.id === placedBoundaryId
                      ? { ...child, position: { ...anchor.position }, data: withPublicPortTemperature(child.data) }
                      : child
                  )),
                },
              } as FoldNodeData,
            };
          }
          return node;
        }),
      });
      const attachmentTemperatureState = mergeTemperatureState(
        get().nodes,
        get().edges,
        materialNodeId,
        placedBoundaryId,
        materialId,
      );
      const attached = attachSystemBoundaryToAnchor(
        get().nodes,
        get().edges,
        materialNodeId,
        placedBoundaryId,
      );
      if (attached) {
        set(attached);
        get().solve();
      } else {
        set({ notice: attachmentTemperatureState === 'compatible'
          ? runtimeT('interaction', 'store.system.incompatibleState', '系统端口与当前物质状态不兼容，未添加系统')
          : temperatureMergeFailureNotice('system', attachmentTemperatureState) });
      }
      const after = get();
      const survivingBoundaryId = after.nodes.some((node) => node.id === placedBoundaryId)
        ? placedBoundaryId
        : after.nodes.some((node) => node.id === materialNodeId)
          ? materialNodeId
          : undefined;
      const freshGroup = after.nodes.find((node) => node.id === groupId && node.data.kind === 'group');
      const connected = !!survivingBoundaryId
        && freshGroup?.data.kind === 'group'
        && (freshGroup.data as FoldNodeData).subgraph.boundaryNodeIds.includes(survivingBoundaryId)
        && !after.nodes.some((node) => node.id === materialNodeId && materialNodeId !== survivingBoundaryId)
        && !after.nodes.some((node) => node.id === placedBoundaryId && placedBoundaryId !== survivingBoundaryId);
      if (!connected) {
        const reason = after.notice ?? '系统端口与当前物质状态不兼容，未添加系统';
        set({ nodes: beforeNodes, edges: beforeEdges, inspectedEdge: beforeInspectedEdge, notice: reason });
        get().solve();
        set({ notice: reason });
        return undefined;
      }
      set({ notice: runtimeT('interaction', 'store.system.addedAndConnected', '已添加「{{name}}」并连接{{material}}', { name: template.name, material: nameOf(materialId) }) });
      return groupId;
    } finally {
      get().endHistoryBatch();
    }
  }),

  deleteUserSystemTemplate: (templateId) => {
    const template = get().userSystemTemplates.find((candidate) => candidate.id === templateId);
    if (!template) return;
    set({
      userSystemTemplates: get().userSystemTemplates.filter((candidate) => candidate.id !== templateId),
      notice: runtimeT('interaction', 'store.system.deleted', '已从系统库删除「{{name}}」', { name: template.name }),
    });
  },

  deselectAll: () => set({
    nodes: mapNodesDeep(get().nodes, (n) => (n.selected ? { ...n, selected: false } : n)),
    edges: get().edges.map((e) => (e.selected ? { ...e, selected: false } : e)),
    inspectedEdge: null,
  }),

  addSourceProcess: (materialNodeId, processId) => {
    const process = processById.get(processId);
    const transform = process?.canvasMode === 'driver'
      ? DRIVER_TRANSFORMS.find((candidate) => candidate.id === processId)
      : undefined;
    if (transform) get().addDriverEdge(materialNodeId, transform);
    else addProcess(get, set, materialNodeId, processId, 'source');
  },
  addDestProcess: (materialNodeId, processId) => {
    const process = processById.get(processId);
    const transform = process?.canvasMode === 'driver'
      ? DRIVER_TRANSFORMS.find((candidate) => candidate.id === processId)
      : undefined;
    if (transform) get().addDriverEdge(materialNodeId, transform);
    else addProcess(get, set, materialNodeId, processId, 'dest');
  },

  // 从物质目录加驱动:不自动接全 I/O,而是落裸节点 + 一条待配(pending)连接边(无速率、红虚线、求解忽略)。
  //  source = 节点→物质(它应产)、dest = 物质→节点(它应耗)。用户在该节点选配方/配置覆盖此物质 → 边升级为真流量、消红。
  addBareDriver: (materialNodeId, processId, side) => {
    const { nodes, edges } = get();
    const matNode = nodes.find((n) => n.id === materialNodeId && n.data.kind === 'material');
    if (!matNode) return;
    const proc = processById.get(processId);
    if (!proc) return;
    if (proc.canvasMode === 'driver') {
      const transform = DRIVER_TRANSFORMS.find((candidate) => candidate.id === processId);
      if (transform) get().addDriverEdge(materialNodeId, transform);
      return;
    }
    const mismatchNotice = itemPortMismatchNotice(matNode, proc, side);
    if (mismatchNotice) {
      set({ notice: mismatchNotice });
      return;
    }
    const powerStationConfig = proc.entityId === POWER_CONTROL_STATION_ENTITY_ID
      ? normalizePowerControlStationConfig({ materialId: proc.inputs[0]?.materialId })
      : undefined;
    const farmStationConfig = proc.entityId === FARM_STATION_ENTITY_ID
      ? normalizeFarmStationConfig(DEFAULT_FARM_STATION_CONFIG)
      : undefined;
    const cx = matNode.position.x + (side === 'source' ? -340 : 340);
    const id = nextId('proc');
    const data: ProcessNodeData = proc.entityId === SAP_TREE_ID
      ? { kind: 'process', processId, recipeIds: [processId], sapTree: DEFAULT_SAP_TREE_CONFIG, count: 1, pinned: true }
      : proc.entityId === ALGAE_HABITAT_ID
        ? { kind: 'process', processId: ALGAE_HABITAT_PROCESS_ID, recipeIds: [ALGAE_HABITAT_PROCESS_ID], algaeHabitat: DEFAULT_ALGAE_HABITAT_CONFIG }
      : proc.entityId === DATA_MINER_ID
        ? { kind: 'process', processId: DATA_MINER_PROCESS_ID, recipeIds: [DATA_MINER_PROCESS_ID], dataMiner: { ...DEFAULT_DATA_MINER_CONFIG } }
      : proc.entityId === ICE_MACHINE_ID
        ? { kind: 'process', processId: ICE_MACHINE_PROCESS_ID, recipeIds: [ICE_MACHINE_PROCESS_ID], iceMachine: DEFAULT_ICE_MACHINE_NODE_CONFIG }
      : proc.entityId === RESEARCH_REACTOR_ID
        ? { kind: 'process', processId: RESEARCH_REACTOR_PROCESS_ID, recipeIds: [RESEARCH_REACTOR_PROCESS_ID], researchReactor: DEFAULT_RESEARCH_REACTOR_NODE_CONFIG }
      : proc.entityId === GEOTHERMAL_HEAT_PUMP_ID
        ? { kind: 'process', processId: GEOTHERMAL_HEAT_PUMP_PROCESS_ID, recipeIds: [GEOTHERMAL_HEAT_PUMP_PROCESS_ID], geothermalHeatPump: DEFAULT_GEOTHERMAL_HEAT_PUMP_NODE_CONFIG, count: 1, pinned: true }
      : proc.entityId === RADBOLT_GENERATOR_ID
        ? { kind: 'process', processId, recipeIds: [], radboltGenerator: DEFAULT_RADBOLT_GENERATOR_CONFIG }
      : proc.entityId === MANUAL_GENERATOR_ID
        ? { kind: 'process', processId: MANUAL_GENERATOR_PROCESS_ID, recipeIds: [MANUAL_GENERATOR_PROCESS_ID], manualGenerator: DEFAULT_MANUAL_GENERATOR_CONFIG }
      : isRobotEnergyProcess(processId)
        ? { kind: 'process', processId, recipeIds: [processId], robotEnergy: normalizeRobotEnergyConfig(undefined, processId) }
      : powerStationConfig
        ? { kind: 'process', processId, recipeIds: [processId], powerControlStation: powerStationConfig }
      : farmStationConfig
        ? { kind: 'process', processId, recipeIds: [processId], farmStation: farmStationConfig }
      : processId === 'd:bionic'
        ? { kind: 'process', processId, recipeIds: [], bionic: DEFAULT_BIONIC_CONFIG }
        : {
            kind: 'process',
            processId,
            recipeIds: [],
            ...(proc.kind === 'transition' ? { transition: newTransitionNodeConfig(processId) } : {}),
          };
    const pendingEdgeId = nextId('e');
    const procNode: AppNode = {
      id,
      type: 'process',
      position: { x: cx, y: matNode.position.y },
      data,
      autoPlacement: {
        anchorId: materialNodeId,
        edgeId: pendingEdgeId,
        direction: side === 'source' ? 'left' : 'right',
      },
    };
    const pe: Edge = side === 'source'
      ? { id: pendingEdgeId, source: id, target: materialNodeId, type: 'rate', animated: false, data: { pending: true } }
      : { id: pendingEdgeId, source: materialNodeId, target: id, type: 'rate', animated: false, data: { pending: true } };
    set({ nodes: [...nodes, procNode], edges: [...edges, pe] });
    if (proc.entityId === SAP_TREE_ID) {
      get().setSapTreeConfig(id, DEFAULT_SAP_TREE_CONFIG);
      return id;
    }
    if (proc.entityId === ALGAE_HABITAT_ID) {
      const materialId = (matNode.data as MaterialNodeData).materialId;
      get().setAlgaeHabitatConfig(id, {
        ...DEFAULT_ALGAE_HABITAT_CONFIG,
        ambientCO2: side === 'dest' && materialId === 'CarbonDioxide',
      });
      return id;
    }
    if (proc.entityId === DATA_MINER_ID) {
      get().setDataMinerConfig(id, DEFAULT_DATA_MINER_CONFIG);
      return id;
    }
    if (proc.entityId === ICE_MACHINE_ID) {
      const materialId = (matNode.data as MaterialNodeData).materialId;
      get().setIceMachineConfig(id, {
        ...DEFAULT_ICE_MACHINE_NODE_CONFIG,
        outputMaterialId: materialId === 'Snow' ? 'Snow' : 'Ice',
      });
      return id;
    }
    if (proc.entityId === RESEARCH_REACTOR_ID) {
      get().setResearchReactorConfig(id, DEFAULT_RESEARCH_REACTOR_NODE_CONFIG);
      return id;
    }
    if (proc.entityId === GEOTHERMAL_HEAT_PUMP_ID) {
      get().setGeothermalHeatPumpConfig(id, DEFAULT_GEOTHERMAL_HEAT_PUMP_NODE_CONFIG);
      return id;
    }
    if (proc.entityId === RADBOLT_GENERATOR_ID) {
      get().setRadboltGeneratorConfig(id, DEFAULT_RADBOLT_GENERATOR_CONFIG);
      return id;
    }
    if (proc.entityId === MANUAL_GENERATOR_ID) {
      get().setManualGeneratorConfig(id, DEFAULT_MANUAL_GENERATOR_CONFIG);
      get().setProcessCount(id, 1);
      return id;
    }
    if (isRobotEnergyProcess(processId)) {
      get().setRobotEnergyConfig(id, normalizeRobotEnergyConfig(undefined, processId));
      get().setProcessCount(id, 1);
      return id;
    }
    if (powerStationConfig) {
      get().setPowerControlStationConfig(id, powerStationConfig);
      return id;
    }
    if (farmStationConfig) {
      get().setFarmStationConfig(id, farmStationConfig);
      return id;
    }
    if (processId === OIL_WELL_PROCESS_ID) {
      get().addRecipeToProcess(id, processId);
      get().setProcessCount(id, 1);
      return id;
    }
    // MaterialDetail 已经知道用户点选的是哪一条相变；必须在第一次 solve 前直接
    // 对账完整端口。若先保留单条 pending 边再求解，温度同步会只在临时展开图中
    // 补齐产物/Heat，随后重水合又丢掉这些新端口，并因 recipeIds 已写入而无法重试。
    if (proc.kind === 'transition') {
      get().setTransitionConfig(id, newTransitionNodeConfig(processId));
      return id;
    }
    get().solve();
    return id;
  },

  addMaterialPlacementIntent: (materialNodeId, intent) => {
    const before = get();
    const materialNode = before.nodes.find((node) => node.id === materialNodeId && node.data.kind === 'material');
    const materialId = materialNode?.data.kind === 'material'
      ? (materialNode.data as MaterialNodeData).materialId
      : undefined;
    const catalogProcess = processById.get(intent.process.id);
    if (!materialNode || materialId !== intent.anchor.materialId) {
      set({ notice: runtimeT('interaction', 'store.capability.materialMismatch', '候选能力与当前物质不一致，未创建节点') });
      return undefined;
    }
    if (!catalogProcess || intent.providerId !== catalogProcess.calculation.providerId) {
      set({ notice: runtimeT('interaction', 'store.capability.stale', '候选能力的数据已失效，请重新打开物质面板') });
      return undefined;
    }
    const anchorItemMaterial = effectiveItemMaterialBinding(
      materialId,
      (materialNode.data as MaterialNodeData).itemMaterial,
    );
    if (!materialCapabilityPortMatchesItemMaterial(intent.anchor, anchorItemMaterial)) {
      set({ notice: runtimeT('interaction', 'store.capability.primaryElementMismatch', '候选能力与当前物品的主要元素不一致，未创建节点') });
      return undefined;
    }

    const side = intent.anchor.direction === 'output' ? 'source' : 'dest';
    let processNodeId: string | undefined;
    let failure: string | undefined;
    get().beginHistoryBatch();
    try {
      processNodeId = get().addBareDriver(materialNodeId, catalogProcess.id, side);
      if (!processNodeId) {
        failure = runtimeT('interaction', 'store.capability.cannotCreateNode', '无法创建候选节点');
      } else {
        const applied = applyMaterialPlacementProviderConfig(get(), processNodeId, intent);
        if (!applied.ok) {
          failure = runtimeT('interaction', 'store.capability.providerRejected', '计算 Provider 拒绝了该候选能力配置');
        }
      }

      if (!failure && processNodeId) {
        const placedEdge = get().edges.find((edge) => (
          intent.anchor.direction === 'output'
            ? edge.source === processNodeId && edge.target === materialNodeId
            : edge.source === materialNodeId && edge.target === processNodeId
        ));
        const evidence = placedEdge ? edgeCalculationEvidenceRef(placedEdge) : undefined;
        const placedMaterialNode = get().nodes.find((node) => (
          node.id === materialNodeId && node.data.kind === 'material'
        ));
        const placedItemMaterial = placedMaterialNode?.data.kind === 'material'
          ? effectiveItemMaterialBinding(
            materialId,
            (placedMaterialNode.data as MaterialNodeData).itemMaterial,
          )
          : undefined;
        if (!placedEdge || (placedEdge.data as { pending?: boolean } | undefined)?.pending) {
          failure = runtimeT(
            'interaction',
            'store.capability.portNotCreated',
            '配置后没有生成{{material}}{{direction}}端口',
            {
              material: nameOf(materialId),
              direction: runtimeT(
                'interaction',
                intent.anchor.direction === 'output' ? 'store.capability.output' : 'store.capability.input',
                intent.anchor.direction === 'output' ? '输出' : '输入',
              ),
            },
          );
        } else if (!evidence || evidence.providerId !== intent.providerId || evidence.portKey !== intent.anchor.portKey) {
          failure = runtimeT('interaction', 'store.capability.evidenceMismatch', '配置后{{material}}端口与候选证据不一致', {
            material: nameOf(materialId),
          });
        } else if (
          intent.anchor.itemMaterial
          && placedItemMaterial?.primaryElementId !== intent.anchor.itemMaterial.primaryElementId
        ) {
          failure = runtimeT('interaction', 'store.capability.configuredPrimaryElementMismatch', '配置后{{material}}的主要元素与候选能力不一致', {
            material: nameOf(materialId),
          });
        }
      }
    } catch (error) {
      failure = runtimeT('interaction', 'store.capability.configurationError', '候选能力配置异常：{{error}}', {
        error: error instanceof Error ? error.message : String(error),
      });
    } finally {
      if (failure) {
        set({
          nodes: before.nodes,
          edges: before.edges,
          moduleLabels: before.moduleLabels,
          inspectedEdge: before.inspectedEdge,
          notice: runtimeT('interaction', 'store.capability.placementRolledBack', '{{failure}}，已撤销本次放置', { failure }),
        });
        get().solve();
        // solve 只更新派生态；保留失败原因，不让求解提示覆盖原子放置提示。
        set({ notice: runtimeT('interaction', 'store.capability.placementRolledBack', '{{failure}}，已撤销本次放置', { failure }) });
        processNodeId = undefined;
      }
      get().endHistoryBatch();
    }
    return processNodeId;
  },

  applyMaterialPlacementIntentToNode: (materialNodeId, targetNodeId, sourceIntent) => {
    const before = get();
    const fail = (
      kind: 'missing' | 'conflict' | 'incompatible',
      reason: string,
    ): MaterialCapabilityApplyResult => {
      set({ notice: reason });
      return Object.freeze({ ok: false, kind, reason });
    };
    const materialNode = before.nodes.find((node) => node.id === materialNodeId && node.data.kind === 'material');
    const targetNode = before.nodes.find((node) => node.id === targetNodeId && node.data.kind === 'process');
    if (!materialNode || materialNode.data.kind !== 'material') {
      return fail('missing', runtimeT('interaction', 'store.capability.currentMaterialMissing', '当前物质节点已不存在'));
    }
    if (!targetNode || targetNode.data.kind !== 'process') {
      return fail('incompatible', runtimeT('interaction', 'store.capability.visibleDriverOnly', '能力只能应用到当前画布直接可见的普通驱动，不能穿透折叠系统'));
    }
    const materialData = materialNode.data as MaterialNodeData;
    if (materialData.materialId !== sourceIntent.anchor.materialId) {
      return fail('incompatible', runtimeT('interaction', 'store.capability.materialMismatchShort', '候选能力与当前物质不一致'));
    }
    const targetData = targetNode.data as ProcessNodeData;
    const targetProcess = processById.get(targetData.processId);
    if (!targetProcess) return fail('missing', runtimeT('interaction', 'store.capability.targetDriverMissing', '目标驱动的数据已不存在'));
    const targetState = materialCapabilityTargetState(sourceIntent, targetProcess, targetData);
    if (!('intent' in targetState)) {
      return fail(targetState.kind, runtimeT('interaction', 'store.capability.targetIncompatible', '该能力不能应用到当前驱动'));
    }
    const intent = targetState.intent;
    const anchorItemMaterial = effectiveItemMaterialBinding(materialData.materialId, materialData.itemMaterial);
    if (!materialCapabilityPortMatchesItemMaterial(intent.anchor, anchorItemMaterial)) {
      return fail('incompatible', runtimeT('interaction', 'store.capability.primaryElementMismatchShort', '候选能力与当前物品的主要元素不一致'));
    }
    const direction = intent.anchor.direction;
    const findProviderEdge = (state: Pick<AppState, 'nodes' | 'edges'>) => state.edges.find((edge) => {
      const direct = direction === 'output'
        ? edge.source === targetNodeId
        : edge.target === targetNodeId;
      if (!direct) return false;
      const materialEndId = direction === 'output' ? edge.target : edge.source;
      const endpoint = state.nodes.find((node) => node.id === materialEndId);
      if (endpoint?.data.kind !== 'material' || (endpoint.data as MaterialNodeData).materialId !== materialData.materialId) return false;
      const evidence = edgeCalculationEvidenceRef(edge);
      return evidence?.providerId === intent.providerId && evidence?.portKey === intent.anchor.portKey;
    });

    if (targetState.kind === 'already-active') {
      const existingEdge = findProviderEdge(before);
      if (!existingEdge) return fail('missing', runtimeT('interaction', 'store.capability.activePortMissing', '能力已启用，但画布中缺少对应的 Provider 真实端口'));
      const existingMaterialId = direction === 'output' ? existingEdge.target : existingEdge.source;
      if (existingMaterialId !== materialNodeId) {
        const existingMaterialNode = before.nodes.find((node) => (
          node.id === existingMaterialId && node.data.kind === 'material'
        ));
        if (!existingMaterialNode || existingMaterialNode.data.kind !== 'material') {
          return fail('missing', runtimeT('interaction', 'store.capability.activeEndpointMissing', '能力已启用，但对应物质端点已不存在'));
        }
        const existingItemMaterial = effectiveItemMaterialBinding(
          materialData.materialId,
          (existingMaterialNode.data as MaterialNodeData).itemMaterial,
        );
        if (
          anchorItemMaterial
          && existingItemMaterial
          && anchorItemMaterial.primaryElementId !== existingItemMaterial.primaryElementId
        ) {
          return fail(
            'incompatible',
            runtimeT('interaction', 'store.capability.activePrimaryMaterialMismatch', '能力已有端口与当前{{material}}的主要材料不同，不能连接', {
              material: nameOf(materialData.materialId),
            }),
          );
        }
        const separatedByDriver = before.edges.some((edge) => (
          ((edge.source === materialNodeId && edge.target === existingMaterialId)
            || (edge.source === existingMaterialId && edge.target === materialNodeId))
          && !!(edge.data as { driver?: unknown } | undefined)?.driver
        ));
        if (separatedByDriver) {
          return fail('incompatible', runtimeT('interaction', 'store.capability.transformedStates', '能力已有端口与当前物质分别表示转化前后状态，不能连接'));
        }
        const temperatureState = mergeTemperatureState(
          before.nodes,
          before.edges,
          materialNodeId,
          existingMaterialId,
          materialData.materialId,
        );
        if (temperatureState !== 'compatible') {
          return fail('incompatible', temperatureMergeFailureNotice('capability', temperatureState));
        }
        get().beginHistoryBatch();
        try {
          get().mergeMaterialNodes(materialNodeId, existingMaterialId);
        } finally {
          get().endHistoryBatch();
        }
      }
      return Object.freeze({ ok: true, kind: 'connected' });
    }

    let failure: string | undefined;
    get().beginHistoryBatch();
    try {
      const directSource = direction === 'output' ? targetNodeId : materialNodeId;
      const directTarget = direction === 'output' ? materialNodeId : targetNodeId;
      if (!get().edges.some((edge) => edge.source === directSource && edge.target === directTarget)) {
        set({
          edges: [...get().edges, {
            id: nextId('e'),
            source: directSource,
            target: directTarget,
            type: 'rate',
            animated: false,
            data: { pending: true },
          }],
        });
      }
      const applied = applyMaterialPlacementProviderConfig(get(), targetNodeId, intent);
      if (!applied.ok) {
        failure = runtimeT('interaction', 'store.capability.providerRejected', '计算 Provider 拒绝了该候选能力配置');
      }
      if (!failure) {
        const placedEdge = findProviderEdge(get());
        if (!placedEdge || (placedEdge.data as { pending?: boolean } | undefined)?.pending) {
          failure = runtimeT('interaction', 'store.capability.realPortNotCreated', '配置后没有生成{{material}}真实端口', {
            material: nameOf(materialData.materialId),
          });
        }
      }
    } catch (error) {
      failure = runtimeT('interaction', 'store.capability.applicationError', '应用能力异常：{{error}}', {
        error: error instanceof Error ? error.message : String(error),
      });
    } finally {
      if (failure) {
        set({
          nodes: before.nodes,
          edges: before.edges,
          moduleLabels: before.moduleLabels,
          inspectedEdge: before.inspectedEdge,
          notice: runtimeT('interaction', 'store.capability.configurationRolledBack', '{{failure}}，已撤销本次配置', { failure }),
        });
        get().solve();
        set({ notice: runtimeT('interaction', 'store.capability.configurationRolledBack', '{{failure}}，已撤销本次配置', { failure }) });
      }
      get().endHistoryBatch();
    }
    return failure
      ? Object.freeze({ ok: false, kind: 'incompatible', reason: failure })
      : Object.freeze({ ok: true, kind: 'applied' });
  },

  // 蛋转化(自然失活/孵化屠宰):从蛋节点直接拉**多条驱动边**(每个产物一条),都标转化名「孵化屠宰/自然失活」——
  //  无连接点、无过程节点。多条边共享同一 group → store-bridge 合成**一个**隐藏过程「消耗 1 蛋 → 产出全部产物(肉+蛋壳)」,
  //  保证一颗蛋同时出两样、不被各驱动边重复消耗(普通驱动边是 1→1,这里要 1→多)。
  addEggConversion: (eggNodeId, processId) => {
    const { nodes, edges } = get();
    const eggNode = nodes.find((n) => n.id === eggNodeId && n.data.kind === 'material');
    if (!eggNode) return;
    const proc = processById.get(processId);
    if (!proc) return;
    const group = `${processId}#${eggNodeId}`;
    if (edges.some((e) => (e.data as { driver?: { group?: string } })?.driver?.group === group)) return; // 已有同款 → 不重复
    const scope = componentOf(nodes, edges, eggNodeId);
    const short = forkShortOf(proc);
    const eggMatId = (eggNode.data as MaterialNodeData).materialId;
    const eggGs = flowToGs(eggMatId, 1); // 「1 个蛋/周期」对应的 g/s — 用来把每蛋产量换成显示数值
    let newNodes: AppNode[] = [...nodes];
    const newEdges: Edge[] = [...edges];
    let b = 0;
    proc.outputs.forEach((out) => {
      const existing = newNodes.find((n) => n.data.kind === 'material' && (n.data as { materialId: string }).materialId === out.materialId && scope.has(n.id));
      const pos: XYPosition = existing ? existing.position : { x: eggNode.position.x + 420, y: eggNode.position.y + b * 120 };
      const [nn, mId] = ensureMaterialNode(newNodes, out.materialId, pos, scope);
      newNodes = nn;
      // 第二行=每蛋产量(肉=kcal/个、壳/其余=kg/个):产物 g/s = 蛋 g/s × 转化比 → flowDisplayValue 换成产物单位下的数。
      const sub = `${flowDisplayValue(out.materialId, eggGs * out.rate)} ${flowUnitWord(out.materialId)}/个`;
      // 驱动边:蛋(material)→产物(material),data.driver 带 group(同组合成一过程)+ nameOnly(只标转化名)+ sub(每蛋产量第二行)。
      newEdges.push({ id: nextId('e'), source: eggNodeId, target: mId, type: 'rate', animated: false,
        data: { driver: { ratio: out.rate, short, group, nameOnly: true, sub }, label: short, continuous: true } });
      if (!existing) b++;
    });
    set({ nodes: newNodes, edges: newEdges });
    get().solve();
  },

  // 驱动边(material→material 隐式转化):连一条 data.driver 边(桥接里=隐藏的消耗→产出过程)，不建过程节点。
  //  本物质是 transform.source(去处) → 建本→新目标;是 transform.target(来源) → 建新源→本。另一端物质节点按需复用/新建。
  addDriverEdge: (materialNodeId, transform, anchorSide) => {
    const { nodes, edges } = get();
    const existingNodeIds = new Set(nodes.map((node) => node.id));
    const matNode = nodes.find((n) => n.id === materialNodeId);
    if (!matNode || matNode.data.kind !== 'material') return;
    const materialData = matNode.data as MaterialNodeData;
    const thisMatId = materialData.materialId;
    const scope = componentOf(nodes, edges, materialNodeId);
    let srcNode: string;
    let newNodes = nodes;
    const outputSpecs = driverTransformOutputs(transform);
    const anchoredOutputIndex = outputSpecs.findIndex((output) => output.target === thisMatId);
    const outputNodes = new Map<string, string>();
    const sameMaterialTransform = transform.source === transform.target && thisMatId === transform.source;
    const resolvedAnchorSide = anchorSide ?? 'dest';
    if (sameMaterialTransform) {
      const alreadyAnchored = edges.some((edge) => {
        const driver = (edge.data as { driver?: { transformId?: string } } | undefined)?.driver;
        if (driver?.transformId !== transform.id) return false;
        return resolvedAnchorSide === 'source'
          ? edge.target === materialNodeId
          : edge.source === materialNodeId;
      });
      if (alreadyAnchored) return;
      if (resolvedAnchorSide === 'source') {
        [newNodes, srcNode] = appendDetachedMaterialNode(
          nodes,
          transform.source,
          { x: matNode.position.x - 340, y: matNode.position.y },
          scope,
          materialData.itemMaterial,
        );
        outputNodes.set(transform.target, materialNodeId);
      } else {
        srcNode = materialNodeId;
        const [nextNodes, targetNodeId] = appendDetachedMaterialNode(
          nodes,
          transform.target,
          { x: matNode.position.x + 340, y: matNode.position.y },
          scope,
          materialData.itemMaterial,
        );
        newNodes = nextNodes;
        outputNodes.set(transform.target, targetNodeId);
      }
    } else if (thisMatId === transform.source) {
      srcNode = materialNodeId;
      for (const [index, output] of outputSpecs.entries()) {
        const [nextNodes, targetNodeId] = ensureMaterialNode(
          newNodes,
          output.target,
          { x: matNode.position.x + 340, y: matNode.position.y + index * 110 },
          scope,
        );
        newNodes = nextNodes;
        outputNodes.set(output.target, targetNodeId);
      }
    } else if (anchoredOutputIndex >= 0) {
      [newNodes, srcNode] = ensureMaterialNode(nodes, transform.source, { x: matNode.position.x - 340, y: matNode.position.y }, scope);
      for (const [index, output] of outputSpecs.entries()) {
        if (index === anchoredOutputIndex) {
          outputNodes.set(output.target, materialNodeId);
          continue;
        }
        const [nextNodes, targetNodeId] = ensureMaterialNode(
          newNodes,
          output.target,
          { x: matNode.position.x, y: matNode.position.y + (index - anchoredOutputIndex) * 110 },
          scope,
        );
        newNodes = nextNodes;
        outputNodes.set(output.target, targetNodeId);
      }
    } else return;
    if (edges.some((edge) => {
      const driver = (edge.data as { driver?: { transformId?: string } } | undefined)?.driver;
      return edge.source === srcNode && (driver?.transformId === transform.id
        || (driver != null && edge.target === outputNodes.get(transform.target)));
    })) return; // 已有同款驱动边
    // 自然掉落驱动边：比例 R 依所连植物配置动态算（找本系统内产 {plantId} 的植物节点；缺省用 transform.ratio）。
    let ratio = transform.ratio;
    let naturalDrop: { plantId: string } | undefined;
    if (transform.id.startsWith('drop:')) {
      const plantId = transform.source;
      const plantNode = newNodes.find((n) => scope.has(n.id) && n.data.kind === 'process'
        && processById.get((n.data as ProcessNodeData).processId)?.entityId === plantId
        && processById.get((n.data as ProcessNodeData).processId)?.kind === 'plant');
      const cfg = plantNode?.data.kind === 'process' ? (plantNode.data as ProcessNodeData).plant : undefined;
      if (cfg) ratio = naturalDropRatio(plantId, cfg);
      naturalDrop = { plantId };
    }
    // 物质→物质驱动边：带 icon/note 的边按图标展示，供自然掉落等轻量变换使用。
    //  sub=转化比值(1:1 不显、两产物才显 0.5 等)；无周期概念的变换不显吞吐。
    const resolvedOutputs = outputSpecs.map((output, index) => index === 0 ? { ...output, ratio } : output);
    const group = resolvedOutputs.length > 1 ? transform.id : undefined;
    const drvBase = {
      short: transform.short,
      nameOnly: transform.nameOnly,
      naturalDrop,
      icon: transform.icon,
      note: transform.note,
      group,
      forced: transform.forced,
      transformId: transform.id,
      hideRatio: transform.hideRatio,
    };
    const newEdges: Edge[] = resolvedOutputs.map((output) => ({
      id: nextId('e'),
      source: srcNode,
      target: outputNodes.get(output.target)!,
      type: 'rate',
      animated: false,
      data: {
        driver: {
          ...drvBase,
          ratio: output.ratio,
          sub: output.sub ?? (transform.icon && !transform.hideRatio
            ? convRatioSub(transform.source, output.target, output.ratio)
            : undefined),
        },
        label: transform.short,
        continuous: true,
      },
    }));
    const sourceAnchorEdge = !existingNodeIds.has(srcNode)
      ? newEdges.find((edge) => existingNodeIds.has(edge.target))
      : undefined;
    if (sourceAnchorEdge) {
      newNodes = markNodeForAutoPlacement(newNodes, srcNode, {
        anchorId: sourceAnchorEdge.target,
        edgeId: sourceAnchorEdge.id,
        direction: 'left',
      });
    }
    for (const edge of newEdges) {
      if (existingNodeIds.has(edge.target)) continue;
      newNodes = markNodeForAutoPlacement(newNodes, edge.target, {
        anchorId: edge.source,
        edgeId: edge.id,
        direction: 'right',
      });
    }
    set({ nodes: newNodes, edges: [...edges, ...newEdges] });
    get().solve();
  },

  mergeProcessNodes: (targetId, sourceId) => {
    if (targetId === sourceId) return;
    const { nodes, edges } = get();
    const tgt = nodes.find((n) => n.id === targetId);
    const src = nodes.find((n) => n.id === sourceId);
    if (!tgt || !src || tgt.data.kind !== 'process' || src.data.kind !== 'process') return;
    if (isRocketProcessId(tgt.data.processId) || isRocketProcessId(src.data.processId)) return;
    if (tgt.hidden || src.hidden) return;
    const tEntity = processById.get((tgt.data as ProcessNodeData).processId)?.entityId;
    const sEntity = processById.get((src.data as ProcessNodeData).processId)?.entityId;
    if (!tEntity || tEntity !== sEntity) return; // 仅同实体可合并
    const targetData = tgt.data as ProcessNodeData;
    const sourceData = src.data as ProcessNodeData;
    if (targetData.processId === 'd:standard' || sourceData.processId === 'd:standard') {
      get().setNotice(runtimeT('interaction', 'store.merge.duplicant', '标准复制人节点不能直接合并，以免人数与厕所、洗手或娱乐设施的服务关系被重复计算；请分别设置节点人数。'));
      return;
    }
    if (tEntity === POWER_CONTROL_STATION_ENTITY_ID) {
      get().setNotice(runtimeT('interaction', 'store.merge.powerControlStation', '电控站使用专属单原料配置，不支持直接合并节点；请保留为独立电控站，或在面板中切换精炼金属。'));
      return;
    }
    if (isPowerTinkerableGenerator(tEntity)) {
      get().setNotice(runtimeT('interaction', 'store.merge.tunableGenerator', '可调校发电机不直接合并节点，以免安装台数、燃料端口与芯片维护量被静默改写；可在同一节点的配方区添加其他燃料。'));
      return;
    }
    if (tEntity === DATA_MINER_ID && normalizeDataMinerConfig(targetData.dataMiner).temperatureC
      !== normalizeDataMinerConfig(sourceData.dataMiner).temperatureC) {
      get().setNotice(runtimeT('interaction', 'store.merge.dataMiner', '两个数据挖掘仪的机器温度不同，不能直接合并；请先统一机器温度。'));
      return;
    }
    if ((manualWorkProfileOf(tEntity) || tEntity === OXYLITE_REFINERY_ID || automaticBatchSupportForEntity(tEntity)) && !sameManualWorkConfig(tEntity, targetData.manualWork, sourceData.manualWork)) {
      get().setNotice(runtimeT('interaction', 'store.merge.manualWorkstation', '两个人工工作站的操作者属性、光照或房间条件不同，不能直接合并；请先统一“复制人工作效率”设置。'));
      return;
    }
    const targetFacility = duplicantFacilityByProcessId.get(targetData.processId);
    const sourceFacility = duplicantFacilityByProcessId.get(sourceData.processId);
    if (targetFacility && sourceFacility) {
      const targetRuntime = targetData.duplicantFacility;
      const sourceRuntime = sourceData.duplicantFacility;
      const runtimeDiffers = (targetRuntime?.lit === true) !== (sourceRuntime?.lit === true)
        || normalizeHotTubOccupancy(targetRuntime?.occupancy) !== normalizeHotTubOccupancy(sourceRuntime?.occupancy)
        || (targetRuntime?.spaceRacerTurbo === true) !== (sourceRuntime?.spaceRacerTurbo === true);
      if (runtimeDiffers) {
        get().setNotice(runtimeT('interaction', 'store.merge.serviceFacility', '两个服务设施的光照或同时使用人数不同，不能直接合并；请先统一运行条件。人物使用频率由各自输出的设施使用事件表达。'));
        return;
      }
    }
    const hasPendingPort = edges.some((edge) => (
      edge.source === targetId || edge.target === targetId || edge.source === sourceId || edge.target === sourceId
    ) && !!(edge.data as { pending?: boolean } | undefined)?.pending);
    if (hasPendingPort) {
      get().setNotice(runtimeT('interaction', 'store.merge.pendingConfiguration', '有节点仍待配置，不能合并；请先完成配置，待红色虚线消失后再合并。'));
      return;
    }

    // 合并激活配方集合(去重);processId 身份保持 target 的。排序语义:先保留 target 顺序,再补 source 顺序。
    const combined = uniqueStrings([...recipeIdsOf(targetData), ...recipeIdsOf(sourceData)]);
    const combinedOrder = compactRecipeOrder([
      ...recipeOrderOf(targetData),
      ...recipeOrderOf(sourceData),
      ...combined,
    ].filter((id) => combined.includes(id)));

    // source 的非边界边重指到 target，再去重（同 source>target 只留一条），删自环
    const isBoundary = (e: Edge) => !!(e.data as { boundary?: boolean })?.boundary;
    const seen = new Set<string>();
    const newEdges = edges
      .map((e) => {
        if (isBoundary(e)) return e;
        if (e.source === sourceId) return { ...e, source: targetId };
        if (e.target === sourceId) return { ...e, target: targetId };
        return e;
      })
      .filter((e) => {
        if (isBoundary(e)) return true;
        if (e.source === e.target) return false;
        const key = `${e.source}>${e.target}`;
        if (seen.has(key)) return false;
        seen.add(key);
        return true;
      });
    const newNodes = nodes
      .filter((n) => n.id !== sourceId)
      .map((n) => (n.id === targetId ? { ...n, data: { ...n.data, recipeIds: combined, recipeOrder: combinedOrder } } : n));
    set({ nodes: newNodes, edges: newEdges });
    if (isPowerTinkerableGenerator(tEntity)) get().setGeneratorTuneConfig(targetId, targetData.generatorTune ?? {});
    else get().solve();
  },

  mergeMaterialNodes: (targetId, sourceId, groupPath = []) => {
    if (targetId === sourceId) return;
    const original = get();
    const scoped = groupPath.length > 0;
    const scope = scoped ? foldSubgraphAtPath(original.nodes, groupPath) : original;
    if (!scope || ![targetId, sourceId].every((id) => scope.nodes.some((node) => node.id === id && node.data.kind === 'material'))) return;
    // A closed system's interfaces must stay distinct when edited from outside.
    // Merging them would silently turn an input/output pair into a hidden loop.
    // Opening that system exposes the actual connections and permits an intentional merge.
    if (scope.nodes.some((node) => node.data.kind === 'group'
      && node.data.subgraph.boundaryNodeIds.includes(targetId)
      && node.data.subgraph.boundaryNodeIds.includes(sourceId))) {
      get().setNotice(runtimeT('interaction', 'store.merge.foldPorts',
        '同一折叠子图的端口不能在外部合并；如需调整内部连接，请进入子图操作。'));
      return;
    }
    const { nodes, edges } = scoped ? flattenFoldSubgraphs(original.nodes, original.edges) : original;
    // UI 约定 source=被拖节点、target=落点。普通物质仍保留落点；但折叠边界 id 同时被
    // group.subgraph.boundaryNodeIds 和子图内部边引用，不能因为它主动拖向外部节点就被删除。
    // 因此双方仅一方是折叠边界时，总是保留边界节点，让两个拖动方向得到同一结果。
    const boundaryIds = foldBoundaryNodeIds(original.nodes);
    const sourceIsBoundary = boundaryIds.has(sourceId);
    const targetIsBoundary = boundaryIds.has(targetId);
    const sourceDepth = scoped ? systemMaterialOwnerDepth(original.sourceGraph, sourceId) : 0;
    const targetDepth = scoped ? systemMaterialOwnerDepth(original.sourceGraph, targetId) : 0;
    const keepId = sourceDepth !== targetDepth
      ? sourceDepth < targetDepth ? sourceId : targetId
      : sourceIsBoundary && !targetIsBoundary ? sourceId : targetId;
    const dropId = keepId === targetId ? sourceId : targetId;
    const tgt = nodes.find((n) => n.id === keepId);
    const src = nodes.find((n) => n.id === dropId);
    if (!tgt || !src || tgt.data.kind !== 'material' || src.data.kind !== 'material') return;
    if (!scoped && (tgt.hidden || src.hidden)) return;
    const materialId = (tgt.data as MaterialNodeData).materialId;
    if (materialId !== (src.data as MaterialNodeData).materialId) return; // 仅同名可并
    const separatingDriver = edges.find((edge) => (
      ((edge.source === keepId && edge.target === dropId)
        || (edge.source === dropId && edge.target === keepId))
      && !!(edge.data as { driver?: unknown } | undefined)?.driver
    ));
    if (separatingDriver) {
      get().setNotice(runtimeT('interaction', 'store.merge.materialState', '这两个同名物质分别表示转化前后状态，不能合并；如不需要该转换，请直接删除驱动边。'));
      return;
    }
    const targetItemMaterial = effectiveItemMaterialBinding(materialId, (tgt.data as MaterialNodeData).itemMaterial);
    const sourceItemMaterial = effectiveItemMaterialBinding(materialId, (src.data as MaterialNodeData).itemMaterial);
    if (
      targetItemMaterial
      && sourceItemMaterial
      && targetItemMaterial.primaryElementId !== sourceItemMaterial.primaryElementId
    ) {
      get().setNotice(runtimeT('interaction', 'store.merge.primaryElement', '不同主要材料的{{material}}不能合并：{{target}} ≠ {{source}}。', {
        material: nameOf(materialId),
        target: nameOf(targetItemMaterial.primaryElementId),
        source: nameOf(sourceItemMaterial.primaryElementId),
      }));
      return;
    }
    const tempState = mergeTemperatureState(nodes, edges, keepId, dropId, materialId);
    if (tempState !== 'compatible') {
      get().setNotice(temperatureMergeFailureNotice('merge', tempState));
      return;
    }
    const targetTempConfig = (tgt.data as MaterialNodeData).temperature;
    const sourceTempConfig = (src.data as MaterialNodeData).temperature;
    const targetExternalPort = (tgt.data as MaterialNodeData).externalPort;
    const sourceExternalPort = (src.data as MaterialNodeData).externalPort;
    const targetSurplusPolicy = materialSettlement(tgt.data as MaterialNodeData);
    const sourceSurplusPolicy = materialSettlement(src.data as MaterialNodeData);
    const targetAuthoredSettlement = (tgt.data as MaterialNodeData).settlement;
    const sourceAuthoredSettlement = (src.data as MaterialNodeData).settlement;
    if (targetSurplusPolicy !== sourceSurplusPolicy && (
      (targetSurplusPolicy !== 'normal' && sourceSurplusPolicy !== 'normal')
      || targetAuthoredSettlement === 'normal' || sourceAuthoredSettlement === 'normal'
    )) {
      get().setNotice(runtimeT('interaction', 'store.merge.surplusPolicyConflict',
        '两个物料使用不同的余量处理方式；请先统一设置，再合并。'));
      return;
    }
    const targetTransport = normalizeTransportData(tgt.data).transport;
    const sourceTransport = normalizeTransportData(src.data).transport;
    const targetChannel = targetTransport?.channel;
    const sourceChannel = sourceTransport?.channel;
    if (targetChannel != null && sourceChannel != null && targetChannel !== sourceChannel) {
      get().setNotice(runtimeT('interaction', 'store.transportMergeChannels', '两个节点属于不同运输通道；请先统一通道或取消其中一个关联，再合并。'));
      return;
    }
    if (targetTransport && sourceTransport
      && (targetTransport.role !== sourceTransport.role
        || (targetTransport.priority ?? DEFAULT_LOGISTICS_PRIORITY) !== (sourceTransport.priority ?? DEFAULT_LOGISTICS_PRIORITY))) {
      get().setNotice(runtimeT('interaction', 'store.transportMergeSettings', '两个节点使用不同的运输方向或优先级；请先统一运输设置或取消其中一个连接，再合并。'));
      return;
    }
    if (
      targetExternalPort
      && sourceExternalPort
      && !materialExternalPortsEqual(targetExternalPort, sourceExternalPort)
    ) {
      get().setNotice(runtimeT(
        'interaction',
        'store.merge.externalPortConflict',
        '两个物质使用不同的全画布结算，不能静默合并；请先保留其中一个结算设置。',
      ));
      return;
    }
    const inheritedExternalPort = targetExternalPort ?? sourceExternalPort;
    // **只并拖动的这一对**(source → target);不再自动收拢分量内其余同名节点 ——
    //  用户要手动逐一控制(尤其配合剪刀拆分后选择性重组),不想一并就连带把同名的全并了。
    //  注:一分量内可以有多个同名物质节点(各自独立的池),求解按节点而非 materialId 算,无碍。
    const cur = mergeMaterialPair(nodes, edges, keepId, dropId);
    const inheritedItemMaterial = (tgt.data as MaterialNodeData).itemMaterial ?? (src.data as MaterialNodeData).itemMaterial;
    const inheritedTemperature = mergedTemperatureConfig(targetTempConfig, sourceTempConfig);
    const mergedNodes = cur.nodes.map((n) => (n.id === keepId && n.data.kind === 'material'
      ? {
          ...n,
          data: {
            ...n.data,
            externalPort: inheritedExternalPort,
            settlement: targetSurplusPolicy === 'normal'
              ? sourceSurplusPolicy === 'normal' ? targetAuthoredSettlement ?? sourceAuthoredSettlement : sourceSurplusPolicy
              : targetSurplusPolicy,
            settlementSource: undefined,
            transport: targetTransport ?? sourceTransport,
            ...(inheritedTemperature ? { temperature: inheritedTemperature } : {}),
            ...(inheritedItemMaterial ? { itemMaterial: inheritedItemMaterial } : {}),
          },
        }
      : n));
    if (scoped) {
      const remapped = remapSystemMaterialPorts(original.sourceGraph, keepId, dropId);
      const merged = applySystemGraphTopologySolution(remapped, { nodes: mergedNodes, edges: cur.edges });
      const view = projectSystemGraph(merged, original, new Map(original.balance.map((entry) => [entry.nodeId, entry.net])));
      set({ nodes: view.nodes as AppNode[], edges: view.edges });
      get().solve();
      return;
    }
    const keepNode = mergedNodes.find((node) => node.id === keepId && node.data.kind === 'material');
    const syncedNodes = keepNode?.data.kind === 'material'
      ? remapFoldBoundaryIdentity(mergedNodes, keepId, dropId, keepNode.data as MaterialNodeData)
      : mergedNodes;
    set({ nodes: syncedNodes, edges: cur.edges });
    get().solve();
  },

  // 剪刀:多入/多出的物质节点(如「肉」)图太乱、优先级不清 → 拆回**一边一节点**让用户重组。
  //  原节点保留第一条边;其余每条边各拆出一个同名新节点,沿「该边另一端」方向从原节点扇开(各拆点朝各自连接对象散),
  //  外部开口/pin 留在原节点。拆出的节点各自只剩 1 条边 → 各成开口端,等用户拖动重新合并(mergeMaterialNodes)。
  splitEdge: (edgeId, preferredEnd, groupPath = []) => {
    const original = get();
    const scoped = groupPath.length > 0;
    const scope = scoped ? foldSubgraphAtPath(original.nodes, groupPath) : original;
    const scopedEdge = scope?.edges.find(edge => edge.id === edgeId);
    if (!scope || !scopedEdge) return;
    const foldedEdge = !!scopedEdge.data?.fold;
    const flat = scoped ? flattenFoldSubgraphs(original.nodes, original.edges) : original;
    const scopedPositions = new Map(scope.nodes.map(node => [node.id, node.position]));
    const nodes = scoped && !foldedEdge ? flat.nodes.map(node => ({ ...node,
      position: scopedPositions.get(node.id) ?? node.position,
    })) : scope.nodes;
    const edges = scoped && !foldedEdge ? flat.edges : scope.edges;
    const commitSplit = (nextNodes: AppNode[], nextEdges: Edge[]) => {
      if (!scoped) { set({ nodes: nextNodes, edges: nextEdges }); return; }
      let source: SystemSourceGraph;
      let previous: GraphBundle = original;
      if (foldedEdge) {
        const parentId = groupPath[groupPath.length - 1];
        const updated = updateGraphContainingNode(original.nodes, original.edges, parentId, graph => ({
          ...graph, nodes: graph.nodes.map(node => node.id === parentId && node.data.kind === 'group'
            ? { ...node, data: { ...node.data, subgraph: { ...node.data.subgraph, nodes: nextNodes, edges: nextEdges } } } : node),
        }));
        previous = updated.graph;
        source = systemSourceFromView(previous.nodes, previous.edges);
      } else {
        const oldPositions = new Map(flat.nodes.map(node => [node.id, node.position]));
        source = applySystemGraphTopologySolution(original.sourceGraph, {
          nodes: nextNodes.map(node => ({ ...node, position: oldPositions.get(node.id) ?? node.position })), edges: nextEdges,
        });
      }
      source = pruneDetachedSystemPorts(original.sourceGraph, source);
      const view = projectSystemGraph(source, previous,
        new Map(original.balance.map(entry => [entry.nodeId, entry.net])));
      set({ nodes: view.nodes as AppNode[], edges: view.edges });
    };
    const e = edges.find((x) => x.id === edgeId);
    if (!e) return;
    const touchCount = (id: string) => edges.filter((x) => x.source === id || x.target === id).length;
    if ((e.data as { fold?: boolean } | undefined)?.fold) {
      const groupId = [e.source, e.target].find((id) => nodes.find((node) => node.id === id)?.data.kind === 'group');
      const boundaryId = [e.source, e.target].find((id) => nodes.find((node) => node.id === id)?.data.kind === 'material');
      const group = groupId ? nodes.find((node) => node.id === groupId && node.data.kind === 'group') : undefined;
      const boundary = boundaryId ? nodes.find((node) => node.id === boundaryId && node.data.kind === 'material') : undefined;
      if (!groupId || !boundaryId || !group || group.data.kind !== 'group' || !boundary || boundary.data.kind !== 'material') return;

      // fold 边是由子图 boundaryNodeId 派生的可视边，不能像真实边一样只改根图端点：
      // 下一次 solve 会立即按旧 id 重建 fold 边，并把新物质变成孤点。剪切时把该系统
      // 的整个边界身份迁移到新节点，其他系统/真实驱动仍留在原节点。
      const belongsToSelectedGroup = (edge: Edge) => (
        !!(edge.data as { fold?: boolean } | undefined)?.fold
        && ((edge.source === groupId && edge.target === boundaryId)
          || (edge.source === boundaryId && edge.target === groupId))
      );
      const childEdgeIds = scoped ? new Set(compileSystemGraph(systemSourceFromView(
        group.data.subgraph.nodes as AppNode[], group.data.subgraph.edges)).edges.map(edge => edge.id)) : undefined;
      const hasOtherConnection = edges.some((edge) => (
        (edge.source === boundaryId || edge.target === boundaryId) && !belongsToSelectedGroup(edge)
      )) || !!childEdgeIds && flat.edges.some(edge => (edge.source === boundaryId || edge.target === boundaryId) && !childEdgeIds.has(edge.id));
      if (!hasOtherConnection) {
        get().setNotice(runtimeT('interaction', 'store.cut.systemAlreadyIndependent', '「{{material}}」已经是该系统的独立物质端,无需剪开', { material: nameOf((boundary.data as MaterialNodeData).materialId) }));
        return;
      }

      const dx = group.position.x - boundary.position.x;
      const dy = group.position.y - boundary.position.y;
      const len = Math.hypot(dx, dy) || 1;
      const newId = nextId('mat');
      const {
        externalPort: _sharedCanvasSettlement,
        transport: _transportConnection,
        foldPortDirection: _previousLocalDirection,
        ...splitRootData
      } = boundary.data as MaterialNodeData;
      const newBoundaryData: MaterialNodeData = {
        ...splitRootData,
        foldPortDirection: e.source === boundaryId ? 'input' : 'output',
      };
      const newNode: AppNode = {
        id: newId,
        type: 'material',
        position: {
          x: boundary.position.x + (dx / len) * 150,
          y: boundary.position.y + (dy / len) * 150,
        },
        // 新根只表示被剪开的独立物质身份。全画布结算仍属于原根，系统接口
        // 方向则只写进下方 remap 后的子图副本，不能在这里复制任一维度。
        data: splitRootData,
      };
      const remappedGroup = remapFoldBoundaryIdentity(
        [group],
        newId,
        boundaryId,
        newBoundaryData,
      )[0];
      const remappedEdges = edges.map((edge) => {
        if (!belongsToSelectedGroup(edge)) return edge;
        return {
          ...edge,
          id: `fold:${groupId}:${newId}:${edge.source === boundaryId ? 'in' : 'out'}`,
          source: edge.source === boundaryId ? newId : edge.source,
          target: edge.target === boundaryId ? newId : edge.target,
        };
      });
      const withRemappedGroup = nodes.map((node) => (node.id === groupId ? remappedGroup : node));
      const nextNodes = refreshSplitItemMaterialOrigins(
        [...withRemappedGroup, newNode],
        remappedEdges,
        new Set([boundaryId, newId]),
      );
      commitSplit(nextNodes, remappedEdges);
      get().solve();
      return;
    }
    const driverGroup = (e.data as { driver?: { group?: string } } | undefined)?.driver?.group;
    if (driverGroup) {
      if (preferredEnd === 'source') {
        const source = nodes.find((n) => n.id === e.source);
        if (source?.data.kind !== 'material') return;
        // 一个分组驱动用多条边表达“一份输入同时产出多个结果”。剪输入时必须把
        // 同组且同源的全部产物边一起迁走，否则会把一个隐藏配方拆成多个重复输入。
        const groupedEdges = edges.filter((edge) => (
          edge.source === e.source
          && (edge.data as { driver?: { group?: string } } | undefined)?.driver?.group === driverGroup
        ));
        const groupedEdgeIds = new Set(groupedEdges.map((edge) => edge.id));
        const hasOtherConnection = edges.some((edge) => (
          (edge.source === e.source || edge.target === e.source) && !groupedEdgeIds.has(edge.id)
        ));
        if (!hasOtherConnection) {
          get().setNotice(runtimeT('interaction', 'store.cut.inputAlreadyIndependent', '「{{material}}」已经是该驱动的独立输入端,无需剪开', { material: nameOf((source.data as MaterialNodeData).materialId) }));
          return;
        }
        const sourceData = source.data as MaterialNodeData;
        const target = nodes.find((n) => n.id === e.target);
        const dx = (target?.position.x ?? source.position.x + 100) - source.position.x;
        const dy = (target?.position.y ?? source.position.y) - source.position.y;
        const len = Math.hypot(dx, dy) || 1;
        const newId = nextId('mat');
        const newNode: AppNode = {
          id: newId,
          type: 'material',
          position: {
            x: source.position.x + (dx / len) * 150,
            y: source.position.y + (dy / len) * 150,
          },
          data: withDefaultMaterialSurplusPolicy({
            kind: 'material',
            materialId: sourceData.materialId,
            ...(sourceData.temperature ? { temperature: { ...sourceData.temperature } } : {}),
            ...(sourceData.itemMaterial ? { itemMaterial: sourceData.itemMaterial } : {}),
            ...(sourceData.testMaterial ? { testMaterial: { ...sourceData.testMaterial, createdForPortId: undefined } } : {}),
          }),
        };
        const newEdges = edges.map((edge) => (groupedEdgeIds.has(edge.id) ? { ...edge, source: newId } : edge));
        const newNodes = refreshSplitItemMaterialOrigins([...nodes, newNode], newEdges, new Set([source.id, newId]));
        commitSplit(newNodes, newEdges);
        get().solve();
        return;
      }
      const target = nodes.find((n) => n.id === e.target);
      if (target?.data.kind !== 'material') return;
      if (touchCount(e.target) <= 1) {
        get().setNotice(runtimeT('interaction', 'store.cut.alreadyIndependent', '「{{material}}」已经是独立物质端,无需剪开', { material: nameOf((target.data as MaterialNodeData).materialId) }));
        return;
      }
      const targetData = target.data as MaterialNodeData;
      const materialId = targetData.materialId;
      const source = nodes.find((n) => n.id === e.source);
      const dx = target.position.x - (source?.position.x ?? target.position.x - 100);
      const dy = target.position.y - (source?.position.y ?? target.position.y);
      const len = Math.hypot(dx, dy) || 1;
      const pos: XYPosition = { x: target.position.x - (dx / len) * 150, y: target.position.y - (dy / len) * 150 };
      const newId = nextId('mat');
      const newNode: AppNode = {
        id: newId,
        type: 'material',
        position: pos,
        data: withDefaultMaterialSurplusPolicy({
          kind: 'material',
          materialId,
          ...(targetData.temperature ? { temperature: { ...targetData.temperature } } : {}),
          ...(targetData.itemMaterial ? { itemMaterial: targetData.itemMaterial } : {}),
          ...(targetData.testMaterial ? { testMaterial: { ...targetData.testMaterial, createdForPortId: undefined } } : {}),
        }),
      };
      const newEdges = edges.map((x) => (x.id === edgeId ? { ...x, target: newId } : x));
      const newNodes = refreshSplitItemMaterialOrigins([...nodes, newNode], newEdges, new Set([target.id, newId]));
      commitSplit(newNodes, newEdges);
      get().solve();
      return;
    }
    // 驱动边可按点击半区明确指定 source(输入)或 target(输出)。普通边未指定时
    // 保持旧行为：在两端里寻找共享物质端，且两端都满足时优先 source。
    const candidateEnds = preferredEnd ? [e[preferredEnd]] : [e.source, e.target];
    const matEnd = candidateEnds.find((id) => {
      const n = nodes.find((nn) => nn.id === id);
      return n?.data.kind === 'material' && touchCount(id) > 1;
    });
    if (!matEnd) {
      get().setNotice(preferredEnd
        ? runtimeT('interaction', 'store.cut.driverEndAlreadyIndependent', '这条驱动边的{{direction}}已经是独立端，无需剪开', {
          direction: runtimeT(
            'interaction',
            preferredEnd === 'source' ? 'store.capability.input' : 'store.capability.output',
            preferredEnd === 'source' ? '输入' : '输出',
          ),
        })
        : runtimeT('interaction', 'store.cut.edgeAlreadyIndependent', '这条边两端已经是独立端，无需剪开'));
      return;
    }
    const hub = nodes.find((n) => n.id === matEnd)!;
    const hubData = hub.data as MaterialNodeData;
    const materialId = hubData.materialId;
    const otherId = e.source === matEnd ? e.target : e.source;
    const other = nodes.find((n) => n.id === otherId);
    // 新节点沿「枢纽 → 对端」方向偏开,贴近它现在唯一的连接对象。
    const dx = (other?.position.x ?? hub.position.x) - hub.position.x;
    const dy = (other?.position.y ?? hub.position.y + 100) - hub.position.y;
    const len = Math.hypot(dx, dy) || 1;
    const pos: XYPosition = { x: hub.position.x + (dx / len) * 150, y: hub.position.y + (dy / len) * 150 };
    const newId = nextId('mat');
    const newNode: AppNode = {
      id: newId,
      type: 'material',
      position: pos,
      data: withDefaultMaterialSurplusPolicy({
        kind: 'material',
        materialId,
        ...(hubData.temperature ? { temperature: { ...hubData.temperature } } : {}),
        ...(hubData.itemMaterial ? { itemMaterial: hubData.itemMaterial } : {}),
        ...(hubData.testMaterial ? { testMaterial: { ...hubData.testMaterial, createdForPortId: undefined } } : {}),
      }),
    };
    const newEdges = edges.map((x) => (x.id !== edgeId ? x : x.source === matEnd ? { ...x, source: newId } : { ...x, target: newId }));
    const newNodes = refreshSplitItemMaterialOrigins([...nodes, newNode], newEdges, new Set([matEnd, newId]));
    commitSplit(newNodes, newEdges);
    get().solve();
  },

  // 驱动整合(折叠):把框选的驱动 + 纯内部物质移入 group.subgraph;边界物质留在主图,经视觉边连卡片。
  foldSelection: (name) => {
    const { nodes, edges, balance } = get();
    const byId = new Map(nodes.map((n) => [n.id, n]));
    const balanceByNode = new Map(balance.map((entry) => [entry.nodeId, entry.net] as const));
    const sel = new Set(nodes.filter((n) => n.selected && (n.data.kind === 'process' || n.data.kind === 'material')).map((n) => n.id));
    if (sel.size < 2) return null;
    const otherEnd = (e: Edge, id: string) => (e.source === id ? e.target : e.target === id ? e.source : null);
    // 要藏的成员:① 选中的驱动;② 选中的「真·内部中间物」= 所有邻居都在选区内、且在区内**既被产又被耗**、
    //   同时没有当前可见外部流。只被产/只被耗/连着区外/确有外部流的物质保留为公开 I/O。
    const hide = new Set<string>();
    // 内部闭合但仍带显式口的物质保留为“潜在边界”：顶层节点隐藏、身份不删。
    // 以后在画中画里把它重新设成有效输入/输出时，可直接恢复而无需重建 id。
    const latentBoundary = new Set<string>();
    for (const id of sel) {
      const n = byId.get(id)!;
      if (n.data.kind === 'process') { hide.add(id); continue; }
      const ep = (n.data as MaterialNodeData).externalPort;
      const ne = edges.filter((e) => e.source === id || e.target === id);
      const allInside = ne.length > 0 && ne.every((e) => { const o = otherEnd(e, id); return o != null && sel.has(o); });
      const producedInside = ne.some((e) => e.target === id && sel.has(e.source)); // 驱动→物质 = 产
      const consumedInside = ne.some((e) => e.source === id && sel.has(e.target)); // 物质→驱动 = 耗
      const displayedValue = ep?.mode === 'pin' ? ep.value : balanceByNode.get(id) ?? 0;
      const visible = visibleMaterialInterfaceDirections(
        ep,
        displayedValue,
        producedInside,
        consumedInside,
        false,
        (n.data as MaterialNodeData).foldPortDirection,
      );
      if (allInside && producedInside && consumedInside && !visible.input && !visible.output) {
        hide.add(id); // 子图内既产又耗，且看不到外部接口 → 真正内部化
        if (ep) latentBoundary.add(id);
      }
    }
    if (![...hide].some((id) => byId.get(id)!.data.kind === 'process')) return null; // 至少要含一个驱动
    // 边界物质 = 留在主图、且有边连到内部成员的物质
    const boundary = new Set<string>();
    for (const e of edges) {
      const a = hide.has(e.source), b = hide.has(e.target);
      if (a === b) continue; // 都藏(内部)/都不藏(无关)→ 跳
      const vis = a ? e.target : e.source;
      if (byId.get(vis)?.data.kind === 'material') boundary.add(vis);
    }
    for (const id of latentBoundary) boundary.add(id);
    // 卡片位置 = 内部成员的几何中心
    const hidden = [...hide].map((id) => byId.get(id)!);
    const cx = hidden.reduce((s, n) => s + n.position.x, 0) / hidden.length;
    const cy = hidden.reduce((s, n) => s + n.position.y, 0) / hidden.length;
    const gid = nextId('grp');
    const customName = name.trim();
    const members = new Set([...hide].filter((id) => !boundary.has(id)));
    const source = foldSystemGraph(systemSourceFromView(nodes, edges), members, {
      id: gid, type: 'system', position: { x: cx, y: cy },
      data: {
        kind: 'system',
        name: customName || integratedDriverDefaultName('zh-CN'),
        foldNameMode: customName ? 'custom' : 'default',
      },
    }, [...boundary].map((id) => {
      const node = byId.get(id)!;
      const direction = node.data.kind === 'material' ? node.data.foldPortDirection : undefined;
      return {
        id: `port:${gid}:${id}`, materialNodeId: id,
        position: { ...node.position }, ...(direction ? { direction } : {}),
      };
    }));
    // Selection and layout belong to the view. Connectivity has already been
    // partitioned exactly once in the source graph above.
    const view = projectSystemGraph(source, {
      nodes: nodes.map((node) => withoutAutoPlacement({ ...node, selected: false })), edges,
    }, balanceByNode);
    set({
      nodes: view.nodes.map((node) => ({ ...node, selected: node.id === gid })) as AppNode[],
      edges: view.edges,
    });
    get().solve();
    return gid;
  },

  unfoldGroup: (groupId, groupPath = []) => {
    const { nodes, edges } = get();
    const unfolded = unfoldGroupAtPath(nodes, edges, groupPath, groupId);
    if (!unfolded.unfolded) return;
    set({
      nodes: unfolded.graph.nodes,
      edges: unfolded.graph.edges,
      previewGroup: get().previewGroup === groupId ? null : get().previewGroup,
    });
    get().solve();
  },

  renameGroup: (groupId, name) => set({
    nodes: mapNodesDeep(get().nodes, (n) => {
      if (n.id !== groupId || n.data.kind !== 'group') return n;
      const data = n.data as FoldNodeData;
      return {
        ...n,
        data: {
          ...data,
          name,
          ...(data.systemOrigin?.source === 'builtin'
            ? { systemOrigin: { ...data.systemOrigin, nameMode: 'custom' as const } }
            : { foldNameMode: 'custom' as const }),
        } as FoldNodeData,
      };
    }),
  }),

  setFoldMemberCanvasVisible: (groupId, nodeId, visible) => set({
    nodes: mapNodesDeep(get().nodes, (node) => {
      if (node.id !== groupId || node.data.kind !== 'group') return node;
      const data = node.data as FoldNodeData;
      const hidden = new Set(data.canvasHiddenNodeIds ?? []);
      if (visible) hidden.delete(nodeId);
      else hidden.add(nodeId);
      return {
        ...node,
        data: {
          ...data,
          canvasHiddenNodeIds: hidden.size > 0 ? [...hidden] : undefined,
        } as FoldNodeData,
      };
    }),
  }),

  setFoldMaterialBoundary: (groupPath, materialNodeId, setting) => {
    const path = typeof groupPath === 'string' ? [groupPath] : [...groupPath];
    if (path.length === 0) return;
    if (setting?.mode === 'interface') {
      const subgraph = foldSubgraphAtPath(get().nodes, path);
      if (!subgraph || !supportsFoldSystemInterfaceDirection(subgraph, materialNodeId, setting.direction)) {
        get().setNotice(runtimeT(
          'interaction',
          'store.system.interfaceDirectionMismatch',
          '这个方向与系统内部连接不符：系统输入必须在内部消耗该物质，系统输出必须在内部生产该物质。',
        ));
        return;
      }
    }
    // 兼容旧调用：画布外部结算是共享物质的全局条件，只改 externalPort；
    // 它和某张系统卡片自己的接口方向是两个彼此独立的维度。
    if (setting?.mode === 'external') {
      get().setExternalPort(materialNodeId, setting.port);
      return;
    }

    // 系统接口方向只写入指定 groupPath 的子图副本，绝不能清除共享根物质
    // 已有的固定端、平衡断点或物流结算。
    let nextNodes = get().nodes;
    // 根物质不能继承任何历史 foldPortDirection；该方向只属于具体卡片。
    nextNodes = nextNodes.map((node) => {
      if (node.id !== materialNodeId || node.data.kind !== 'material') return node;
      const { foldPortDirection: _rootDirection, ...rootData } = node.data as MaterialNodeData;
      return { ...node, data: rootData };
    });
    const updated = updateFoldMaterialBoundaryAtPath(
      nextNodes,
      path,
      materialNodeId,
      setting?.mode === 'interface' ? setting.direction : undefined,
    );
    if (!updated.updated) return;
    // 自动求解开关只暂停数值求解。接口晋升、显隐和折叠视觉边属于结构同步，
    // 必须立即完成，否则手动模式保存/导出会得到半更新的系统。
    const synced = syncFoldVisualEdges(
      updated.nodes,
      get().edges,
      new Map(get().balance.map((entry) => [entry.nodeId, entry.net] as const)),
    );
    set({ nodes: synced.nodes, edges: synced.edges });
    get().solve();
  },

  setFoldPreviewPositions: (groupPath, positions) => {
    const path = typeof groupPath === 'string' ? [groupPath] : [...groupPath];
    if (path.length === 0) return;
    const updateAtPath = (graphNodes: AppNode[], depth: number): AppNode[] => graphNodes.map((node) => {
      if (node.id !== path[depth] || node.data.kind !== 'group') return node;
      const data = node.data as FoldNodeData;
      const children = data.subgraph.nodes as AppNode[];
      const nextChildren = depth === path.length - 1
        ? children.map((child) => (positions[child.id] ? { ...child, position: positions[child.id] } : child))
        : updateAtPath(children, depth + 1);
      return {
        ...node,
        data: {
          ...data,
          subgraph: { ...data.subgraph, nodes: nextChildren },
        } as FoldNodeData,
      };
    });
    set({ nodes: updateAtPath(get().nodes, 0) });
  },

  setModuleLabel: (moduleId, label) => set((s) => {
    const next = { ...s.moduleLabels };
    const clean = label?.trim();
    if (clean) next[moduleId] = clean;
    else delete next[moduleId];
    return { moduleLabels: next };
  }),

  addRecipeToProcess: (procNodeId, processId) => {
    const { nodes, edges } = get();
    const node = findNodeDeep(nodes, procNodeId);
    if (!node || node.data.kind !== 'process') return;
    const pd = node.data as ProcessNodeData;
    if (recipeIdsOf(pd).includes(processId)) return; // 已含该配方
    const proc = processById.get(processId);
    const base = processById.get(pd.processId);
    if (!proc || !base || !processRecipeCanJoinProcess(base, proc)) return; // 同实体及配方版本
    if (proc.kind === 'transition') {
      get().setTransitionConfig(procNodeId, pd.transition ?? newTransitionNodeConfig(processId));
      return;
    }
    const updated = updateGraphContainingNode(nodes, edges, procNodeId, ({ nodes, edges }) => {
      const localNode = nodes.find((n) => n.id === procNodeId);
      if (!localNode || localNode.data.kind !== 'process') return { nodes, edges };
      const localPd = localNode.data as ProcessNodeData;
      // 只在该驱动所在系统内复用同名物质(本系统已有=连，没有=新建，不指向别的系统)
      const scope = componentOf(nodes, edges, procNodeId);
      const wired = wireRecipe(nodes, edges, procNodeId, localNode.position, proc, scope);
      const effectivePorts = effectiveManualRecipePorts(proc, localPd.manualWork);
      // 升级被本配方覆盖的待配(pending)边:set 速率 + 清 pending(其余端口 wireRecipe 已建;本物质靠 hasEdge 去重未重连)。
      const matIdOf = (nid: string) => {
        const n = wired.nodes.find((x) => x.id === nid);
        return n?.data.kind === 'material' ? (n.data as MaterialNodeData).materialId : undefined;
      };
      const upEdges = wired.edges.map((e) => {
        if (!(e.data as { pending?: boolean })?.pending) return e;
        if (e.source !== procNodeId && e.target !== procNodeId) return e;
        const isOut = e.source === procNodeId; // source 待配 = 节点→物质(它应产)
        const mid = matIdOf(isOut ? e.target : e.source);
        if (!mid) return e;
        const port = (isOut ? effectivePorts.outputs : effectivePorts.inputs).find((p) => p.materialId === mid);
        if (!port) return e; // 本配方不覆盖此物质 → 仍 pending(继续爆红)
        return {
          ...e,
          data: recipePortEdgeData(port, proc.continuous, isOut ? 'out' : 'in'),
        };
      });
      const nextRecipeIds = uniqueStrings([...(localPd.recipeIds ?? []), processId]);
      const nextOrder = compactRecipeOrder([
        ...recipeOrderOf(localPd),
        processId,
        ...nextRecipeIds,
      ].filter((id) => nextRecipeIds.includes(id)));
      const newNodes = wired.nodes.map((n) =>
        n.id === procNodeId ? { ...n, data: { ...n.data, recipeIds: nextRecipeIds, recipeOrder: nextOrder } } : n,
      );
      return {
        nodes: newNodes,
        edges: [...bindCalculationEvidenceRefs(newNodes, upEdges, procNodeId)],
      };
    }, true);
    if (!updated.updated) return;
    set({ nodes: updated.graph.nodes, edges: updated.graph.edges });
    get().solve();
  },

  removeRecipeFromProcess: (procNodeId, processId) => {
    const { nodes, edges } = get();
    const node = findNodeDeep(nodes, procNodeId);
    if (!node || node.data.kind !== 'process') return;
    const pd = node.data as ProcessNodeData;
    const all = recipeIdsOf(pd);
    if (!all.includes(processId)) return;
    // 油井的储油石与 OilWellCap 已合并为一个固定采油过程；它不是可移除的配方槽。
    if (pd.processId === OIL_WELL_PROCESS_ID && processId === OIL_WELL_PROCESS_ID) return;
    const updated = updateGraphContainingNode(nodes, edges, procNodeId, ({ nodes, edges }) => {
      const localNode = nodes.find((n) => n.id === procNodeId);
      if (!localNode || localNode.data.kind !== 'process') return { nodes, edges };
      const localPd = localNode.data as ProcessNodeData;
      const remaining = recipeIdsOf(localPd).filter((id) => id !== processId); // 可删到空 = 回到裸节点(只剩实体身份)
      // 剩余配方仍用到的物质 id
      const keptMats = new Set<string>();
      for (const rid of remaining) {
        const p = processById.get(rid);
        if (p) for (const port of [...p.inputs, ...p.outputs]) keptMats.add(port.materialId);
      }
      // 被删配方独占(剩余不再用)的物质
      const removed = processById.get(processId);
      const dropMats = new Set<string>();
      if (removed) for (const port of [...removed.inputs, ...removed.outputs]) if (!keptMats.has(port.materialId)) dropMats.add(port.materialId);
      // 找这些物质对应的、连到本节点的物质节点 id
      const dropMatNodeIds = new Set<string>();
      for (const e of edges) {
        if ((e.data as { pending?: boolean })?.pending) continue; // 待配边不随移除配方而清理(独立期望)
        const matEnd = e.source === procNodeId ? e.target : e.target === procNodeId ? e.source : null;
        if (!matEnd) continue;
        const mn = nodes.find((n) => n.id === matEnd);
        if (mn?.data.kind === 'material' && dropMats.has((mn.data as MaterialNodeData).materialId)) dropMatNodeIds.add(matEnd);
      }
      // 删本节点↔这些物质的边
      let newEdges = edges.filter((e) => !((e.source === procNodeId && dropMatNodeIds.has(e.target)) || (e.target === procNodeId && dropMatNodeIds.has(e.source))));
      // 删后无其它边的物质 → 唯一关联,一并删(连同它的边界边)
      const orphans = new Set<string>();
      for (const mid of dropMatNodeIds) if (!newEdges.some((e) => e.source === mid || e.target === mid)) orphans.add(mid);
      newEdges = newEdges.filter((e) => !orphans.has(e.source) && !orphans.has(e.target));
      const nextOrder = compactRecipeOrder(recipeOrderOf(localPd).filter((id) => remaining.includes(id)));
      const newNodes = nodes
        .filter((n) => !orphans.has(n.id))
        .map((n) => (n.id === procNodeId ? { ...n, data: { ...n.data, recipeIds: remaining, recipeOrder: nextOrder } } : n));
      return { nodes: newNodes, edges: newEdges };
    });
    if (!updated.updated) return;
    set({ nodes: updated.graph.nodes, edges: updated.graph.edges });
    get().solve();
  },

  setEdgePriority: (edgeId, priority) => {
    const state = get();
    const edge = state.edges.find((e) => e.id === edgeId);
    if (!edge) return;
    if (priority !== 5 && !isMeaningfulEdgePriority(state.nodes, state.edges, edge)) return;
    const sourceNode = state.nodes.find((node) => node.id === edge.source);
    const targetNode = state.nodes.find((node) => node.id === edge.target);
    const processNodeId = sourceNode?.data.kind === 'process' && targetNode?.data.kind === 'material'
      ? sourceNode.id
      : sourceNode?.data.kind === 'material' && targetNode?.data.kind === 'process'
        ? targetNode.id
        : undefined;
    const materialNodeId = sourceNode?.data.kind === 'material' && targetNode?.data.kind === 'process'
      ? sourceNode.id
      : sourceNode?.data.kind === 'process' && targetNode?.data.kind === 'material'
        ? targetNode.id
        : undefined;
    const testPortEdge = !!(edge.data as Partial<TestPortEdgeData> | undefined)?.testPort?.id;
    // 测试驱动可用多个端口表达同一物质，但线性图中的优先级身份是
    // “驱动 × 物质”而不是视觉边。同步同组边，避免 UI 显示两个互相冲突的真值。
    const affectedEdgeIds = testPortEdge && processNodeId && materialNodeId
      ? new Set(state.edges.flatMap((candidate) => {
        const samePair = (candidate.source === processNodeId && candidate.target === materialNodeId)
          || (candidate.source === materialNodeId && candidate.target === processNodeId);
        return samePair && (candidate.data as Partial<TestPortEdgeData> | undefined)?.testPort?.id
          ? [candidate.id]
          : [];
      }))
      : new Set([edgeId]);
    set({
      edges: state.edges.map((candidate) =>
        affectedEdgeIds.has(candidate.id)
          ? { ...candidate, data: { ...candidate.data, priority: priority === 5 ? undefined : priority } }
          : candidate,
      ),
    });
    get().solve();
  },

  setRecipeOrder: (procNodeId, recipeIds) => {
    set({
      nodes: mapNodesDeep(get().nodes, (n) => {
        if (n.id !== procNodeId || n.data.kind !== 'process') return n;
        const active = recipeIdsOf(n.data as ProcessNodeData);
        const requested = recipeIds.filter((id) => active.includes(id));
        const order = compactRecipeOrder([...requested, ...active.filter((id) => !requested.includes(id))]);
        return { ...n, data: { ...n.data, recipeOrder: order } };
      }),
    });
    get().solve();
  },

  applyDiagnosticRemedy: (diagnosticId, remedyId) => {
    const diagnostic = get().diagnostics.find((candidate) => candidate.id === diagnosticId);
    if (!diagnostic) return false;
    const remedy = diagnostic.remedies.find((candidate) =>
      candidate.id === remedyId && candidate.verification === 'resolves');
    if (!remedy) return false;

    get().beginHistoryBatch();
    try {
      const action = remedy.action;
      if (action.kind === 'set-material-balance') {
        get().setExternalPort(action.materialNodeId, {
          mode: 'balance',
          dir: action.direction === 'input' ? 'in' : 'out',
        });
      } else if (action.kind === 'release-process-count') {
        get().setProcessCount(action.processNodeId, undefined);
      } else if (action.kind === 'release-boundary-pin') {
        get().setExternalPort(action.materialNodeId, {
          mode: 'balance',
          dir: action.direction === 'input' ? 'in' : 'out',
        });
      } else {
        get().setExternalPort(action.materialNodeId, {
          mode: 'balance',
          dir: action.direction === 'input' ? 'in' : 'out',
        });
      }
    } finally {
      get().endHistoryBatch();
    }

    const resolved = !get().diagnostics.some((candidate) =>
      candidate.id === diagnosticId || candidate.code === diagnostic.code);
    get().setNotice(diagnosticRemedyNotice(resolved));
    return true;
  },

  setMaterialSurplusPolicy: (materialNodeId, policy) => {
    if (policy !== null && !['hold', 'all'].includes(policy)) return;
    get().setMaterialSettlement(materialNodeId, policy === 'all' ? 'all' : policy === 'hold' ? 'breakpoint' : 'normal');
  },

  setMaterialSettlement: (materialNodeId, mode) => {
    if (!['normal', 'breakpoint', 'all'].includes(mode)) return;
    const node = findNodeDeep(get().nodes, materialNodeId);
    if (node?.data.kind !== 'material' || !supportsMaterialSurplusPolicy(node.data)) return;
    if (node.data.settlement === mode && node.data.settlementSource !== 'default') return;
    set({ nodes: mapNodesDeep(get().nodes, (candidate) => (
      candidate.id === materialNodeId && candidate.data.kind === 'material'
        ? { ...candidate, data: { ...candidate.data, surplusPolicy: undefined, settlement: mode, settlementSource: undefined,
          externalPort: candidate.data.externalPort?.mode === 'balance' && mode !== 'breakpoint'
            ? undefined : candidate.data.externalPort } }
        : candidate
    )) });
    get().solve();
  },

  // 物质节点的对外开口：pin(固定带符号净值,驱动) / balance(松弛缓冲) / null 清除。开口端不挂 externalPort 时
  //  仍由 storeToLinear 的 autoSlackOpenEnds 自动作隐式输入/输出(节点显幽灵指示器)。
  setExternalPort: (materialNodeId, port, preserveSettlement = false) => {
    // Compatibility for older callers: transport no longer replaces settlement.
    if (port?.mode === 'pool') {
      get().setMaterialTransport(materialNodeId, {
        channel: normalizeLogisticsChannel(port.pool), role: port.role, priority: port.priority,
      });
      return;
    }
    const nextNodes = mapNodesDeep(get().nodes, (n) =>
      n.id === materialNodeId && n.data.kind === 'material'
        ? { ...n, data: { ...n.data, externalPort: port ?? undefined,
          settlementSource: undefined,
          ...(port?.mode === 'balance' ? { settlement: 'breakpoint' as const, surplusPolicy: undefined }
            : port == null && n.data.externalPort?.mode === 'balance' && !preserveSettlement
              ? { settlement: 'normal' as const } : {}) } }
        : n,
    );
    const synced = syncFoldVisualEdges(
      nextNodes,
      get().edges,
      new Map(get().balance.map((entry) => [entry.nodeId, entry.net] as const)),
    );
    set({
      nodes: synced.nodes,
      edges: synced.edges,
    });
    get().solve();
  },

  setMaterialStockAmount: (materialNodeId, stockAmount) => {
    const valid = stockAmount != null && Number.isFinite(stockAmount) && stockAmount > 0 ? stockAmount : undefined;
    const nextNodes = mapNodesDeep(get().nodes, (n) =>
      n.id === materialNodeId && n.data.kind === 'material'
        ? { ...n, data: { ...n.data, stockAmount: valid } }
        : n,
    );
    set({ nodes: nextNodes });
  },

  setMaterialTransport: (materialNodeId, transport) => {
    const { nodes, edges } = get();
    const channel = transport ? normalizeLogisticsChannel(transport.channel) : undefined;
    if (channel != null && (channel.length > 128 || /[\u0000-\u001f\u007f]/.test(channel))) return;
    if (transport?.role != null && transport.role !== 'deposit' && transport.role !== 'withdraw') return;
    if (transport?.priority != null && (!Number.isInteger(transport.priority) || transport.priority < 1 || transport.priority > 9)) return;
    const nextNodes = mapNodesDeep(nodes, (node) => {
      if (node.id !== materialNodeId || node.data.kind !== 'material') return node;
      return { ...node, data: {
        ...normalizeTransportData(node.data),
        transport: channel == null ? undefined : {
          channel,
          ...(transport?.role ? { role: transport.role } : {}),
          ...(transport?.priority != null && transport.priority !== DEFAULT_LOGISTICS_PRIORITY ? { priority: transport.priority } : {}),
        },
      } };
    });
    set({ nodes: nextNodes, edges });
    get().solve();
  },

  setItemMaterial: (materialNodeId, primaryElementId) => {
    const { nodes, edges } = get();
    const updated = updateEveryGraphContainingNode(nodes, edges, materialNodeId, ({ nodes, edges }) => {
      const materialNode = nodes.find((node) => node.id === materialNodeId);
      if (!materialNode || materialNode.data.kind !== 'material') return { nodes, edges };
      const data = materialNode.data as MaterialNodeData;
      if (!isMultiPrimaryElementItem(data.materialId)) return { nodes, edges };
      const valid = primaryElementId == null
        || itemPrimaryElementSpecs(data.materialId).some((spec) => spec.primaryElementId === primaryElementId);
      if (!valid) return { nodes, edges };
      const nextBinding = primaryElementId == null
        ? undefined
        : { primaryElementId, source: 'manual' as const };
      let nextNodes = nodes.map((node) => node.id === materialNodeId
        ? {
            ...node,
            data: {
              ...data,
              itemMaterial: nextBinding,
              // 不同主要元素拥有不同热属性；旧温度不能无条件沿用。
              temperature: undefined,
            } as MaterialNodeData,
          }
        : node);
      let nextEdges = edges;
      const attachedTransitions = nextEdges
        .filter((edge) => edge.source === materialNodeId)
        .map((edge) => edge.target)
        .filter((processNodeId) => {
          const processNode = nextNodes.find((node) => node.id === processNodeId);
          if (processNode?.data.kind !== 'process') return false;
          const process = processById.get((processNode.data as ProcessNodeData).processId);
          if (process?.kind !== 'transition') return false;
          const required = process.inputs[0]?.itemMaterial?.primaryElementId;
          return !nextBinding || !required || required !== nextBinding.primaryElementId;
      });
      for (const processNodeId of attachedTransitions) {
        const removed = removeProcessWithOrphanPorts(nextNodes, nextEdges, processNodeId, new Set([materialNodeId]));
        nextNodes = removed.nodes;
        nextEdges = removed.edges;
      }
      return { nodes: nextNodes, edges: nextEdges };
    });
    if (!updated.updated) return;
    set(updated.graph);
    if (primaryElementId == null) get().setNotice(runtimeT('interaction', 'store.primaryElementCleared', '已清除主要材料；重新选择前不会显示该物品的相变。'));
    get().solve();
  },

  setMaterialTemperature: (materialNodeId, config) => {
    const material = findNodeDeep(get().nodes, materialNodeId);
    if (material?.data.kind === 'material' && isRocketTravelMaterialId(material.data.materialId)) return;
    const temperatureEditVersion = nextTemperatureEditVersion();
    let resolvedConfig = config;
    if (config?.mode === 'variable') {
      const variableName = normalizeTemperatureVariableName(config.variableName ?? '');
      if (!variableName) {
        resolvedConfig = {
          mode: 'solve',
          heatSide: config.heatSide ?? 'output',
        };
      } else {
        const requestedId = typeof config.variableId === 'string' ? config.variableId.trim() : '';
        const variables = temperatureVariablesOf(get().nodes);
        const existingByName = variables.find((variable) => variable.name === variableName);
        const requestedIdOwner = variables.find((variable) => variable.id === requestedId);
        const variableId = existingByName?.id
          ?? (!requestedId || (requestedIdOwner && requestedIdOwner.name !== variableName)
            ? nextTemperatureVariableId()
            : requestedId);
        resolvedConfig = {
          ...config,
          variableId,
          variableName,
        };
      }
    }
    set({
      nodes: mapNodesDeep(get().nodes, (n) => {
        if (n.id !== materialNodeId || n.data.kind !== 'material') return n;
        const md = n.data as MaterialNodeData;
        if (!resolvedConfig || resolvedConfig.mode === 'solve') {
          return {
            ...n,
            data: {
              ...n.data,
              temperature: {
                mode: 'solve' as const,
                heatSide: resolvedConfig?.heatSide === 'input' || resolvedConfig?.heatSide === 'output'
                  ? resolvedConfig.heatSide
                  : md.temperature?.heatSide ?? 'output',
                editedAt: temperatureEditVersion,
              },
            },
          };
        }
        if (resolvedConfig.mode === 'variable') {
          const variableId = typeof resolvedConfig.variableId === 'string' ? resolvedConfig.variableId.trim() : '';
          const variableName = normalizeTemperatureVariableName(resolvedConfig.variableName ?? '');
          if (!variableId || !variableName) return n;
          return {
            ...n,
            data: {
              ...n.data,
              temperature: {
                mode: 'variable' as const,
                variableId,
                variableName,
                heatSide: resolvedConfig.heatSide === 'input' || resolvedConfig.heatSide === 'output'
                  ? resolvedConfig.heatSide
                  : md.temperature?.heatSide ?? 'output',
                editedAt: temperatureEditVersion,
              },
            },
          };
        }
        if (resolvedConfig.mode === 'ignore') {
          return {
            ...n,
            data: {
              ...n.data,
              temperature: {
                mode: 'ignore' as const,
                editedAt: temperatureEditVersion,
              },
            },
          };
        }
        // 超出常压稳定区间在游戏中仍可能由低流量等手段维持；保留用户输入，
        // 由诊断层给出警告，而不是在保存时静默钳制或自动相变。
        const valueC = Number.isFinite(resolvedConfig.valueC) ? resolvedConfig.valueC : undefined;
        return {
          ...n,
          data: {
            ...n.data,
            temperature: {
              mode: resolvedConfig.mode,
              valueC,
              defaultSource: resolvedConfig.mode === 'default' ? resolvedConfig.defaultSource : undefined,
              heatSide: resolvedConfig.heatSide === 'input' || resolvedConfig.heatSide === 'output'
                ? resolvedConfig.heatSide
                : 'output',
              editedAt: temperatureEditVersion,
            },
          },
        };
      }),
    });
    get().solve();
  },

  setTemperatureVariableName: (materialNodeId, rawName) => {
    const name = normalizeTemperatureVariableName(rawName);
    if (!name) return undefined;
    const existing = temperatureVariablesOf(get().nodes).find((variable) => variable.name === name);
    const variableId = existing?.id ?? nextTemperatureVariableId();
    get().setMaterialTemperature(materialNodeId, {
      mode: 'variable',
      variableId,
      variableName: existing?.name ?? name,
    });
    return variableId;
  },

  createTemperatureVariable: (materialNodeId, rawName) => (
    get().setTemperatureVariableName(materialNodeId, rawName)
  ),

  assignTemperatureVariable: (materialNodeId, variableId) => {
    const variable = temperatureVariablesOf(get().nodes).find((candidate) => candidate.id === variableId);
    if (!variable) return;
    get().setMaterialTemperature(materialNodeId, {
      mode: 'variable',
      variableId: variable.id,
      variableName: variable.name,
    });
  },

  renameTemperatureVariable: (variableId, rawName) => {
    const name = normalizeTemperatureVariableName(rawName);
    if (!name) return;
    const duplicate = temperatureVariablesOf(get().nodes).find((candidate) => candidate.id !== variableId && candidate.name === name);
    if (duplicate) {
      get().setNotice(runtimeT('interaction', 'store.temperatureVariableNameExists', '已有同名温度变量，请直接选择'));
      return;
    }
    set({
      nodes: mapNodesDeep(get().nodes, (node) => {
        if (node.data.kind !== 'material') return node;
        const data = node.data as MaterialNodeData;
        if (!validTemperatureVariableRef(data.temperature) || data.temperature.variableId !== variableId) return node;
        return {
          ...node,
          data: {
            ...data,
            temperature: { ...data.temperature, variableName: name },
          },
        };
      }),
    });
  },

  setRecipeHeatMode: (procNodeId, mode) => {
    const heatMode = mode === 'ignore' ? 'ignore' : 'normal';
    const { nodes, edges } = get();
    const updated = updateGraphContainingNode(nodes, edges, procNodeId, ({ nodes, edges }) => {
      const procNode = nodes.find((node) => node.id === procNodeId);
      if (!procNode || procNode.data.kind !== 'process') return { nodes, edges };
      const data = procNode.data as ProcessNodeData;
      const process = processById.get(data.processId);
      if (!process || process.kind !== 'building') return { nodes, edges };
      const nextData: ProcessNodeData = { ...data, heatMode };
      return reconcilePorts(
        nodes,
        edges,
        procNode,
        desiredManualWorkPorts(nextData, data.manualWork ?? {}),
        { heatMode },
      );
    }, true);
    if (!updated.updated) return;
    set({ nodes: updated.graph.nodes, edges: updated.graph.edges });
    get().solve();
  },

  setDriverPortIgnored: (ref, direction, nodeId, ignored) => {
    const state = get();
    const graph = setDriverPortPolicy(state.nodes, state.edges, ref, direction, nodeId, ignored);
    set({ nodes: graph.nodes as AppNode[], edges: graph.edges });
    get().solve();
  },

  setProcessPortIgnored: (procNodeId, port, ignored) => {
    port = { materialId: port.materialId, direction: port.direction,
      ...(port.itemMaterial ? { itemMaterial: port.itemMaterial } : {}) };
    const updated = updateGraphContainingNode(get().nodes, get().edges, procNodeId, ({ nodes, edges }) => {
      const node = nodes.find((candidate) => candidate.id === procNodeId);
      if (!node || node.data.kind !== 'process' || node.data.testDriver) return { nodes, edges };
      const data = node.data as ProcessNodeData;
      if (isProcessPortIgnored(data, port) === ignored) return { nodes, edges };
      const previous = data.ignoredPorts?.find((entry) => processPortKey(entry) === processPortKey(port));
      const remaining = (data.ignoredPorts ?? []).filter((entry) => processPortKey(entry) !== processPortKey(port));
      let ignoredPorts = remaining;
      // Keep every unrelated connection and its metadata. Only the toggled port
      // is restored from the current Provider, never from a saved numeric snapshot.
      const desired = new Map<string, DesiredPort>();
      const byId = new Map(nodes.map((entry) => [entry.id, entry]));
      if (ignored) {
        const connection = edges.find((edge) => {
          const materialId = port.direction === 'input' && edge.target === procNodeId ? edge.source
            : port.direction === 'output' && edge.source === procNodeId ? edge.target : undefined;
          const material = materialId ? byId.get(materialId) : undefined;
          return material?.data.kind === 'material' && material.data.materialId === port.materialId
            && (!port.itemMaterial || !material.data.itemMaterial
              || port.itemMaterial.primaryElementId === material.data.itemMaterial.primaryElementId);
        });
        const materialNodeId = connection && (port.direction === 'input' ? connection.source : connection.target);
        ignoredPorts = [...remaining, { ...port, ...(materialNodeId ? { materialNodeId } : {}) }];
      }
      for (const edge of edges) {
        const direction = edge.target === procNodeId ? 'input' : edge.source === procNodeId ? 'output' : undefined;
        if (!direction) continue;
        const material = byId.get(direction === 'input' ? edge.source : edge.target);
        if (material?.data.kind !== 'material') continue;
        const entry: IgnoredProcessPort = { materialId: material.data.materialId, itemMaterial: material.data.itemMaterial, direction };
        const edgeData = edge.data as Record<string, unknown> | undefined;
        desired.set(processPortKey(entry), {
          ...entry, dir: direction === 'input' ? 'in' : 'out',
          rate: Number(edgeData?.rate ?? 0), edgeData,
        });
      }
      if (!ignored) for (const projection of projectProcessNodeProviderPorts(data)) {
        const native = projection.port;
        if (processPortKey(native) !== processPortKey(port)) continue;
        const temperature = native.temperature?.exact;
        desired.set(processPortKey(port), {
          ...port, dir: port.direction === 'input' ? 'in' : 'out', rate: projection.rate,
          split: true,
          edgeData: {
            ...thermalPortEdgeData(port.materialId, port.direction === 'input' ? 'in' : 'out'),
            ...(temperature?.kind === 'quantity' ? {
              temperatureC: temperature.value,
              ...(port.direction === 'output' ? { fixedProducerTemperature: true } : {}),
            } : {}),
          },
        });
        const previousMaterial = previous?.materialNodeId ? byId.get(previous.materialNodeId) : undefined;
        if (previousMaterial?.data.kind === 'material' && previousMaterial.data.materialId === port.materialId
          && (!port.itemMaterial || !previousMaterial.data.itemMaterial
            || port.itemMaterial.primaryElementId === previousMaterial.data.itemMaterial.primaryElementId)) {
          const source = port.direction === 'input' ? previousMaterial.id : procNodeId;
          const target = port.direction === 'input' ? procNodeId : previousMaterial.id;
          if (!edges.some((edge) => edge.source === source && edge.target === target)) {
            edges = [...edges, flowEdge(source, target, projection.rate, true, port.materialId)];
          }
        }
      }
      return reconcilePorts(nodes, edges, node, desired, { ignoredPorts: ignoredPorts.length ? ignoredPorts : undefined });
    }, true);
    if (!updated.updated) return;
    set({ nodes: updated.graph.nodes, edges: updated.graph.edges });
    get().solve();
  },

  setProcessCount: (procNodeId, count) => {
    const valid = count != null && count > 0; // 钉死 ≤0 无意义(0 只不是固定值)→ 取消钉死,交回求解
    const target = findNodeDeep(get().nodes, procNodeId);
    if (target?.data.kind === 'process' && target.data.processId === 'd:standard') {
      const updated = updateGraphContainingNode(get().nodes, get().edges, procNodeId, ({ nodes, edges }) => {
        const node = nodes.find((item) => item.id === procNodeId)!;
        const next = { ...node.data, count: valid ? count : undefined, pinned: valid } as ProcessNodeData;
        return reconcilePorts(nodes, edges, node,
          desiredDuplicantProviderPorts(processById.get('d:standard')!, next),
          { count: next.count, pinned: next.pinned });
      });
      if (updated.updated) set({ nodes: updated.graph.nodes, edges: updated.graph.edges });
      get().solve();
      return;
    }
    set({
      nodes: mapNodesDeep(get().nodes, (n) =>
        n.id === procNodeId && n.data.kind === 'process'
          ? processById.get((n.data as ProcessNodeData).processId)?.entityId === SAP_TREE_ID
            ? { ...n, data: { ...n.data, count: 1, pinned: true } }
            : { ...n, data: {
              ...n.data,
              count: valid
                ? (isRocketProcessId((n.data as ProcessNodeData).processId) ? Math.min(1, count) : count)
                : undefined,
              pinned: valid,
            } }
          : n,
      ),
    });
    get().solve();
  },

  setProcessFood: (procNodeId, foodId) => {
    get().setProcessFoods(procNodeId, foodId ? [foodId] : []);
  },

  setProcessFoods: (procNodeId, foodIds) => {
    const { nodes, edges } = get();
    const updated = updateGraphContainingNode(nodes, edges, procNodeId, ({ nodes, edges }) => {
      const procNode = nodes.find((n) => n.id === procNodeId);
      if (!procNode || procNode.data.kind !== 'process') return { nodes, edges };
      const pd = procNode.data as ProcessNodeData;
      const proc = processById.get(pd.processId);
      if (!proc?.foodKcalPerCycle) return { nodes, edges };
      const normalizedFoodIds = duplicantFoodIdsOf({ foodIds });
      const nextData: ProcessNodeData = { ...pd, foodIds: normalizedFoodIds, foodId: undefined };
      return reconcilePorts(
        nodes,
        edges,
        procNode,
        desiredDuplicantProviderPorts(proc, nextData),
        { foodIds: normalizedFoodIds, foodId: undefined },
      );
    });
    if (!updated.updated) return;
    set({ nodes: updated.graph.nodes, edges: updated.graph.edges });
    get().solve();
  },

  setDuplicantCalories: (procNodeId, settingId) => {
    const { nodes, edges } = get();
    const updated = updateGraphContainingNode(nodes, edges, procNodeId, ({ nodes, edges }) => {
      const procNode = nodes.find((n) => n.id === procNodeId);
      if (!procNode || procNode.data.kind !== 'process') return { nodes, edges };
      const pd = procNode.data as ProcessNodeData;
      const proc = processById.get(pd.processId);
      if (proc?.id !== 'd:standard') return { nodes, edges };
      const nextData: ProcessNodeData = { ...pd, calorieSetting: settingId };
      return reconcilePorts(
        nodes,
        edges,
        procNode,
        desiredDuplicantProviderPorts(proc, nextData),
        { calorieSetting: settingId },
      );
    });
    if (!updated.updated) return;
    set({ nodes: updated.graph.nodes, edges: updated.graph.edges });
    get().solve();
  },

  setDuplicantConfig: (procNodeId, config) => {
    const { nodes, edges } = get();
    const boundaryIds = foldBoundaryNodeIds(nodes);
    let blocked = false;
    const updated = updateGraphContainingNode(nodes, edges, procNodeId, ({ nodes, edges }) => {
      const procNode = nodes.find((n) => n.id === procNodeId);
      if (!procNode || procNode.data.kind !== 'process') return { nodes, edges };
      const proc = processById.get((procNode.data as ProcessNodeData).processId);
      if (proc?.id !== 'd:standard') return { nodes, edges };
      const merged = normalizeDuplicantConfig(config);
      const pd = procNode.data as ProcessNodeData;
      // A solved count is not an explicit population setting. Keep the saved
      // trait distribution while other settings are edited in automatic mode.
      if (fixedDuplicantPopulation(pd) == null) {
        merged.traitCounts = normalizeDuplicantTraitCounts(pd.duplicant?.traitCounts);
      }
      const desired = desiredDuplicantProviderPorts(proc, { ...pd, duplicant: merged });
      if (protectedSpaceRacerOutput(nodes, edges, procNodeId, boundaryIds, desired,
        SPACE_RACER_TURBO.vomitMaterial.standard, pd.duplicant?.services?.u60Recreation?.spaceRacerTurbo === true)) {
        blocked = true;
        return { nodes, edges };
      }
      const reconciled = reconcilePorts(nodes, edges, procNode, desired, { duplicant: merged });
      return { nodes: reconciled.nodes, edges: reconciled.edges };
    });
    if (blocked) {
      get().setNotice(spaceRacerLinkedNotice());
      return;
    }
    if (!updated.updated) return;
    set({ nodes: updated.graph.nodes, edges: updated.graph.edges });
    get().solve();
  },

  setBionicConfig: (procNodeId, config) => {
    const { nodes, edges } = get();
    const boundaryIds = foldBoundaryNodeIds(nodes);
    let blocked = false;
    const updated = updateGraphContainingNode(nodes, edges, procNodeId, ({ nodes, edges }) => {
      const procNode = nodes.find((n) => n.id === procNodeId);
      if (!procNode || procNode.data.kind !== 'process') return { nodes, edges };
      const proc = processById.get((procNode.data as ProcessNodeData).processId);
      if (proc?.id !== 'd:bionic') return { nodes, edges };
      const merged = normalizeBionicConfigForStore(config);
      // 按电池/润滑配置算端口（电池/空电池/齿轮膏=个，液油/粘渣油=kg），对账增删边。
      const desired = desiredBionicPorts(merged);
      const previous = procNode.data.bionic?.services?.u60Recreation;
      if (protectedSpaceRacerOutput(nodes, edges, procNodeId, boundaryIds, desired,
        SPACE_RACER_TURBO.vomitMaterial.bionic, previous?.spaceRacerTurbo === true)) {
        blocked = true;
        return { nodes, edges };
      }
      const next = reconcilePorts(nodes, edges, procNode, desired, { bionic: merged });
      return { nodes: next.nodes, edges: next.edges };
    });
    if (blocked) {
      get().setNotice(spaceRacerLinkedNotice());
      return;
    }
    if (!updated.updated) return;
    set({ nodes: updated.graph.nodes, edges: updated.graph.edges });
    get().solve();
  },

  setDuplicantFacilityConfig: (procNodeId, config) => {
    const { nodes, edges } = get();
    const boundaryIds = foldBoundaryNodeIds(nodes);
    let blocked = false;
    const updated = updateGraphContainingNode(nodes, edges, procNodeId, ({ nodes, edges }) => {
      const procNode = nodes.find((node) => node.id === procNodeId);
      if (!procNode || procNode.data.kind !== 'process') return { nodes, edges };
      const processId = (procNode.data as ProcessNodeData).processId;
      if (!duplicantFacilityByProcessId.has(processId)) return { nodes, edges };
      const normalized: DuplicantFacilityRuntimeConfig = {
        serviceScaleVersion: 2,
        ...(config.lit === true && u60RecreationByProcessId(processId)?.acceptsLight !== false ? { lit: true } : {}),
        ...(processId === U60_RECREATION.spaceRacer.processId && config.spaceRacerTurbo === true ? { spaceRacerTurbo: true } : {}),
        ...(processId === 'b:HotTub#0'
          ? { occupancy: normalizeHotTubOccupancy(config.occupancy) }
          : {}),
      };
      const previous = procNode.data.duplicantFacility;
      let portNodes = nodes;
      let ignoredPorts = procNode.data.ignoredPorts;
      if (processId === U60_RECREATION.spaceRacer.processId
        && (previous?.spaceRacerTurbo === true) !== (normalized.spaceRacerTurbo === true)) {
        const oldMaterialId = facilityUseMaterialId(processId, previous?.spaceRacerTurbo)!;
        const newMaterialId = facilityUseMaterialId(processId, normalized.spaceRacerTurbo)!;
        const oldInputs = edges.flatMap((edge) => {
          if (edge.target !== procNodeId) return [];
          const material = nodes.find((node) => node.id === edge.source);
          return material?.data.kind === 'material' && material.data.materialId === oldMaterialId ? [{ material, edge }] : [];
        });
        if (oldInputs.some(({ material, edge }) => spaceRacerPortHasOtherConnections(material, edge, edges, boundaryIds))) {
          blocked = true;
          return { nodes, edges };
        }
        const materialNodes = new Set(oldInputs.map(({ material }) => material.id));
        portNodes = nodes.map((node) => node.data.kind === 'material' && materialNodes.has(node.id)
          ? { ...node, data: { ...node.data, materialId: newMaterialId } }
          : node);
        ignoredPorts = ignoredPorts?.map((port) => port.direction === 'input' && port.materialId === oldMaterialId
          ? { ...port, materialId: newMaterialId, materialNodeId: undefined }
          : port);
      }
      const next = reconcilePorts(
        portNodes,
        edges,
        procNode,
        desiredDuplicantFacilityPorts(processId, normalized),
        { duplicantFacility: normalized, recipeIds: [processId], ignoredPorts },
      );
      return { nodes: next.nodes, edges: next.edges };
    });
    if (blocked) {
      get().setNotice(spaceRacerLinkedNotice());
      return;
    }
    if (!updated.updated) return;
    set({ nodes: updated.graph.nodes, edges: updated.graph.edges });
    get().solve();
  },

  setGeyserConfig: (procNodeId, cfg) => {
    const { nodes, edges } = get();
    const updated = updateGraphContainingNode(nodes, edges, procNodeId, ({ nodes, edges }) => {
      const procNode = nodes.find((n) => n.id === procNodeId);
      if (!procNode || procNode.data.kind !== 'process') return { nodes, edges };
      const pd = procNode.data as ProcessNodeData;
      const proc = processById.get(pd.processId);
      if (proc?.kind !== 'geyser') return { nodes, edges };
      const g = (geysers as any[]).find((x) => `geyser/${x.id}` === proc.entityId);
      if (!g) return { nodes, edges };
      const geyser = normalizeGeyserConfig(g, { ...(pd.geyser ?? {}), ...cfg });
      // geyserPorts 算每个端口(增产/温度相变/调谐料按实际喷发占比平均消耗)→ 通用对账(产物相变会换物质节点、调谐料加输入边)。
      const ports = geyserPorts(g, geyser);
      const desired = new Map<string, { materialId: string; rate: number; dir: 'in' | 'out'; edgeData?: Record<string, unknown> }>();
      for (const p of ports.inputs.filter((port) => port.materialId !== 'Power')) {
        desired.set(`${p.materialId}|in`, { materialId: p.materialId, rate: p.rate, dir: 'in' });
      }
      for (const p of ports.outputs.filter((port) => port.materialId !== 'Power')) desired.set(`${p.materialId}|out`, {
        materialId: p.materialId,
        rate: p.rate,
        dir: 'out',
        edgeData: { temperatureC: p.temperatureC ?? ports.meta.tunedTempC },
      });
      const next = reconcilePorts(nodes, edges, procNode, desired, { geyser });
      return { nodes: next.nodes, edges: next.edges };
    });
    if (!updated.updated) return;
    set({ nodes: updated.graph.nodes, edges: updated.graph.edges });
    get().solve();
  },
  setGeyserTuners: (procNodeId, tuners) => get().setGeyserConfig(procNodeId, { tuners }),

  setRadboltGeneratorConfig: (procNodeId, config) => {
    const { nodes, edges } = get();
    const updated = updateGraphContainingNode(nodes, edges, procNodeId, ({ nodes, edges }) => {
      const procNode = nodes.find((n) => n.id === procNodeId);
      if (!procNode || procNode.data.kind !== 'process') return { nodes, edges };
      const pd = procNode.data as ProcessNodeData;
      const proc = processById.get(pd.processId);
      if (proc?.entityId !== RADBOLT_GENERATOR_ID) return { nodes, edges };
      const radboltGenerator = normalizeRadboltGeneratorConfig({ ...(pd.radboltGenerator ?? {}), ...config });
      const next = reconcilePorts(nodes, edges, procNode, desiredRadboltGeneratorPorts(radboltGenerator), { radboltGenerator });
      return { nodes: next.nodes, edges: next.edges };
    });
    if (!updated.updated) return;
    set({ nodes: updated.graph.nodes, edges: updated.graph.edges });
    get().solve();
  },

  setRobotEnergyConfig: (procNodeId, config) => {
    const { nodes, edges } = get();
    const updated = updateGraphContainingNode(nodes, edges, procNodeId, ({ nodes, edges }) => {
      const procNode = nodes.find((node) => node.id === procNodeId);
      if (!procNode || procNode.data.kind !== 'process') return { nodes, edges };
      const data = procNode.data as ProcessNodeData;
      if (!isRobotEnergyProcess(data.processId)) return { nodes, edges };
      const robotEnergy = normalizeRobotEnergyConfig({ ...data.robotEnergy, ...config }, data.processId);
      const stats = robotEnergyStats(data.processId, robotEnergy);
      if (!stats.isFlydo) robotEnergy.battery = 'reusable';
      const desired = new Map<string, DesiredPort>();
      for (const [dir, list] of [['in', stats.inputs], ['out', stats.outputs]] as const) {
        for (const port of list) desired.set(`${port.materialId}|${dir}`, { ...port, dir });
      }
      return reconcilePorts(nodes, edges, procNode, desired, {
        robotEnergy, recipeIds: [data.processId], recipeOrder: undefined,
      });
    }, true);
    if (!updated.updated) return;
    set({ nodes: updated.graph.nodes, edges: updated.graph.edges });
    get().solve();
  },

  setManualGeneratorConfig: (procNodeId, config) => {
    const { nodes, edges } = get();
    const updated = updateGraphContainingNode(nodes, edges, procNodeId, ({ nodes, edges }) => {
      const procNode = nodes.find((n) => n.id === procNodeId);
      if (!procNode || procNode.data.kind !== 'process') return { nodes, edges };
      const pd = procNode.data as ProcessNodeData;
      const proc = processById.get(pd.processId);
      if (proc?.entityId !== MANUAL_GENERATOR_ID) return { nodes, edges };
      const manualGenerator = normalizeManualGeneratorConfig({ ...(pd.manualGenerator ?? {}), ...config });
      return {
        nodes: nodes.map((node) => node.id === procNodeId ? {
          ...node,
          data: {
            ...pd,
            processId: MANUAL_GENERATOR_PROCESS_ID,
            recipeIds: [MANUAL_GENERATOR_PROCESS_ID],
            recipeOrder: undefined,
            manualGenerator,
          },
        } : node),
        edges,
      };
    }, true);
    if (!updated.updated) return;
    set({ nodes: updated.graph.nodes, edges: updated.graph.edges });
    get().solve();
  },

  setAlgaeHabitatConfig: (procNodeId, config) => {
    const { nodes, edges } = get();
    const updated = updateGraphContainingNode(nodes, edges, procNodeId, ({ nodes, edges }) => {
      const procNode = nodes.find((n) => n.id === procNodeId);
      if (!procNode || procNode.data.kind !== 'process') return { nodes, edges };
      const pd = procNode.data as ProcessNodeData;
      const proc = processById.get(pd.processId);
      if (proc?.entityId !== ALGAE_HABITAT_ID) return { nodes, edges };
      const algaeHabitat = normalizeAlgaeHabitatConfig({ ...(pd.algaeHabitat ?? {}), ...config });
      const next = reconcilePorts(nodes, edges, procNode, desiredAlgaeHabitatPorts(algaeHabitat), {
        processId: ALGAE_HABITAT_PROCESS_ID,
        recipeIds: [ALGAE_HABITAT_PROCESS_ID],
        recipeOrder: undefined,
        algaeHabitat,
      });
      return { nodes: next.nodes, edges: next.edges };
    }, true);
    if (!updated.updated) return;
    set({ nodes: updated.graph.nodes, edges: updated.graph.edges });
    get().solve();
  },

  setRocketConfig: (procNodeId, config) => {
    const { nodes, edges } = get();
    const updated = updateGraphContainingNode(nodes, edges, procNodeId, ({ nodes, edges }) => {
      const node = nodes.find((entry) => entry.id === procNodeId);
      if (!node || node.data.kind !== 'process' || !isRocketProcessId(node.data.processId)) return { nodes, edges };
      const processId = node.data.processId;
      const proc = processById.get(processId);
      if (proc?.kind !== 'rocket') return { nodes, edges };
      const current = node.data.rocket ?? defaultRocketConfig(proc.entityId, node.id);
      // Each engine is its own process. Configuration edits cannot change the
      // engine or craft identity, including updates from older UI callers.
      const rocket = resolveRocketPropellants(normalizeRocketConfig({ ...current, ...config,
        engineId: proc.entityId, instanceId: current.instanceId }));
      rocket.modules = orderRocketModules(rocket.modules);
      const ports = rocketPorts(rocket);
      const desired = new Map<string, DesiredPort>();
      for (const [direction, list] of [['in', ports.inputs], ['out', ports.outputs]] as const) {
        for (const port of list) desired.set(`${port.materialId}|${direction}`, {
          materialId: port.materialId, rate: port.rate, dir: direction, split: port.split,
          ...(direction === 'out' && port.materialId === 'Heat'
            ? { edgeData: { thermalSide: '火箭尾焰回收热量' } }
            : direction === 'out' && port.temperatureC != null
              ? { edgeData: {
                temperatureC: port.temperatureC,
                fixedProducerTemperature: port.fixedProducerTemperature === true,
                thermalSide: '火箭尾气产物',
              } }
              : {}),
        });
      }
      return reconcilePorts(nodes, edges, node, desired, {
        processId, recipeIds: [processId], recipeOrder: undefined,
        rocket, mode: undefined,
      });
    }, true);
    if (!updated.updated) return;
    set({ nodes: updated.graph.nodes, edges: updated.graph.edges });
    get().solve();
  },

  setDataMinerConfig: (procNodeId, config) => {
    const { nodes, edges } = get();
    const updated = updateGraphContainingNode(nodes, edges, procNodeId, ({ nodes, edges }) => {
      const node = nodes.find((candidate) => candidate.id === procNodeId);
      if (node?.data.kind !== 'process') return { nodes, edges };
      const data = node.data as ProcessNodeData;
      if (processById.get(data.processId)?.entityId !== DATA_MINER_ID) return { nodes, edges };
      const dataMiner = normalizeDataMinerConfig({ ...data.dataMiner, ...config });
      const ports = dataMinerPorts(dataMiner);
      const desired = new Map<string, DesiredPort>();
      for (const [dir, list] of [['in', ports.inputs], ['out', ports.outputs]] as const) {
        for (const port of list) desired.set(`${port.materialId}|${dir}`, { ...port, dir });
      }
      return reconcilePorts(nodes, edges, node, desired, {
        processId: DATA_MINER_PROCESS_ID, recipeIds: [DATA_MINER_PROCESS_ID], recipeOrder: undefined, dataMiner,
      });
    }, true);
    if (!updated.updated) return;
    set({ nodes: updated.graph.nodes, edges: updated.graph.edges });
    get().solve();
  },

  setIceMachineConfig: (procNodeId, config) => {
    const { nodes, edges } = get();
    const updated = updateGraphContainingNode(nodes, edges, procNodeId, ({ nodes, edges }) => {
      const procNode = nodes.find((node) => node.id === procNodeId);
      if (!procNode || procNode.data.kind !== 'process') return { nodes, edges };
      const pd = procNode.data as ProcessNodeData;
      const proc = processById.get(pd.processId);
      if (proc?.entityId !== ICE_MACHINE_ID) return { nodes, edges };
      const iceMachine = normalizeIceMachineNodeConfig({
        ...(pd.iceMachine ?? {}),
        ...config,
      });
      const next = reconcilePorts(
        nodes,
        edges,
        procNode,
        desiredIceMachinePorts(iceMachine),
        {
          processId: ICE_MACHINE_PROCESS_ID,
          recipeIds: [ICE_MACHINE_PROCESS_ID],
          recipeOrder: undefined,
          iceMachine,
        },
      );
      return syncSharedMaterialTemperatures(next.nodes, next.edges);
    }, true);
    if (!updated.updated) return;
    set({ nodes: updated.graph.nodes, edges: updated.graph.edges });
    get().solve();
  },

  setSteamTurbineConfig: (procNodeId, config) => {
    const { nodes, edges } = get();
    const updated = updateGraphContainingNode(nodes, edges, procNodeId, ({ nodes, edges }) => {
      const procNode = nodes.find((n) => n.id === procNodeId);
      if (!procNode || procNode.data.kind !== 'process') return { nodes, edges };
      const pd = procNode.data as ProcessNodeData;
      const proc = processById.get(pd.processId);
      if (proc?.entityId !== STEAM_TURBINE.id) return { nodes, edges };
      const stampSteamTemp = Object.prototype.hasOwnProperty.call(config, 'steamTempC');
      const cfg = normalizeSteamTurbineNodeConfig({
        ...(pd.steamTurbine ?? {}),
        ...config,
        ...(stampSteamTemp ? { steamTempEditedAt: nextTemperatureEditVersion() } : {}),
      });
      const next = reconcilePorts(nodes, edges, procNode, desiredSteamTurbinePorts(cfg), { steamTurbine: cfg });
      const reattached = reattachSteamTurbineSystemPorts(next.nodes, next.edges, procNodeId);
      const synced = syncSharedMaterialTemperatures(reattached.nodes, reattached.edges);
      return reattachSteamTurbinePhaseHeatBoundary(synced.nodes, synced.edges, procNodeId);
    });
    if (!updated.updated) return;
    set({ nodes: updated.graph.nodes, edges: updated.graph.edges });
    get().solve();
  },

  setResearchReactorConfig: (procNodeId, config) => {
    const { nodes, edges } = get();
    const updated = updateGraphContainingNode(nodes, edges, procNodeId, ({ nodes, edges }) => {
      const procNode = nodes.find((n) => n.id === procNodeId);
      if (!procNode || procNode.data.kind !== 'process') return { nodes, edges };
      const pd = procNode.data as ProcessNodeData;
      const proc = processById.get(pd.processId);
      if (proc?.entityId !== RESEARCH_REACTOR_ID) return { nodes, edges };
      const cfg = normalizeResearchReactorNodeConfig({
        ...(pd.researchReactor ?? {}),
        ...config,
      });
      const next = reconcilePorts(
        nodes,
        edges,
        procNode,
        desiredResearchReactorPorts(cfg),
        {
          processId: RESEARCH_REACTOR_PROCESS_ID,
          recipeIds: [RESEARCH_REACTOR_PROCESS_ID],
          recipeOrder: undefined,
          researchReactor: cfg,
        },
      );
      return syncSharedMaterialTemperatures(next.nodes, next.edges);
    }, true);
    if (!updated.updated) return;
    set({ nodes: updated.graph.nodes, edges: updated.graph.edges });
    get().solve();
  },

  setGeothermalHeatPumpConfig: (procNodeId, config) => {
    const { nodes, edges } = get();
    const updated = updateGraphContainingNode(nodes, edges, procNodeId, ({ nodes, edges }) => {
      const procNode = nodes.find((node) => node.id === procNodeId);
      if (!procNode || procNode.data.kind !== 'process') return { nodes, edges };
      const pd = procNode.data as ProcessNodeData;
      const proc = processById.get(pd.processId);
      if (proc?.entityId !== GEOTHERMAL_HEAT_PUMP_ID) return { nodes, edges };
      const cfg = normalizeGeothermalHeatPumpNodeConfig({
        ...(pd.geothermalHeatPump ?? {}),
        ...config,
      });
      const next = reconcilePorts(
        nodes,
        edges,
        procNode,
        desiredGeothermalHeatPumpPorts(cfg),
        {
          processId: GEOTHERMAL_HEAT_PUMP_PROCESS_ID,
          recipeIds: [GEOTHERMAL_HEAT_PUMP_PROCESS_ID],
          recipeOrder: undefined,
          geothermalHeatPump: cfg,
          count: 1,
          pinned: true,
        },
      );
      return syncSharedMaterialTemperatures(next.nodes, next.edges);
    }, true);
    if (!updated.updated) return;
    set({ nodes: updated.graph.nodes, edges: updated.graph.edges });
    get().solve();
  },

  setGeneratorTuneConfig: (procNodeId, config) => {
    const { nodes, edges } = get();
    const updated = updateGraphContainingNode(nodes, edges, procNodeId, ({ nodes, edges }) => {
      const procNode = nodes.find((node) => node.id === procNodeId);
      if (!procNode || procNode.data.kind !== 'process') return { nodes, edges };
      const pd = procNode.data as ProcessNodeData;
      const proc = processById.get(pd.processId);
      if (!isPowerTinkerableGenerator(proc?.entityId)) return { nodes, edges };
      const normalized = normalizeGeneratorTuneConfig({ ...(pd.generatorTune ?? {}), ...config });
      return reconcileGeneratorTuneMaintenancePort(nodes, edges, procNode, normalized);
    }, true);
    if (!updated.updated) return;
    set({ nodes: updated.graph.nodes, edges: updated.graph.edges });
    get().solve();
  },

  setPowerControlStationConfig: (procNodeId, config) => {
    const { nodes, edges } = get();
    const updated = updateGraphContainingNode(nodes, edges, procNodeId, ({ nodes, edges }) => {
      const procNode = nodes.find((node) => node.id === procNodeId);
      if (!procNode || procNode.data.kind !== 'process') return { nodes, edges };
      const pd = procNode.data as ProcessNodeData;
      const proc = processById.get(pd.processId);
      if (proc?.entityId !== POWER_CONTROL_STATION_ENTITY_ID) return { nodes, edges };
      const normalized = normalizePowerControlStationConfig({ ...(pd.powerControlStation ?? {}), ...config });
      const stats = powerControlStationStats(normalized);
      const desired = new Map<string, DesiredPort>();
      desired.set(`${normalized.materialId}|in`, {
        materialId: normalized.materialId,
        rate: stats.inputRateGs,
        dir: 'in',
      });
      desired.set(`${POWER_STATION_TOOLS_MATERIAL_ID}|out`, {
        materialId: POWER_STATION_TOOLS_MATERIAL_ID,
        rate: stats.outputRateGs,
        dir: 'out',
        itemMaterial: { primaryElementId: normalized.materialId, source: 'recipe' },
      });
      const processId = powerControlStationProcessId(normalized.materialId);
      return reconcilePorts(nodes, edges, procNode, desired, {
        processId,
        recipeIds: [processId],
        recipeOrder: undefined,
        powerControlStation: normalized,
      });
    }, true);
    if (!updated.updated) return;
    set({ nodes: updated.graph.nodes, edges: updated.graph.edges });
    get().solve();
  },

  setFarmStationConfig: (procNodeId, config) => {
    const { nodes, edges } = get();
    const updated = updateGraphContainingNode(nodes, edges, procNodeId, ({ nodes, edges }) => {
      const procNode = nodes.find((node) => node.id === procNodeId);
      if (!procNode || procNode.data.kind !== 'process') return { nodes, edges };
      const pd = procNode.data as ProcessNodeData;
      const proc = processById.get(pd.processId);
      if (proc?.entityId !== FARM_STATION_ENTITY_ID) return { nodes, edges };
      const normalized = normalizeFarmStationConfig({ ...(pd.farmStation ?? {}), ...config });
      const stats = farmStationStats(normalized);
      const desired = new Map<string, { materialId: string; rate: number; dir: 'in' | 'out' }>();
      desired.set(`${FARM_STATION_FERTILIZER_MATERIAL_ID}|in`, {
        materialId: FARM_STATION_FERTILIZER_MATERIAL_ID,
        rate: stats.inputRateGs,
        dir: 'in',
      });
      desired.set(`${FARM_STATION_TOOLS_MATERIAL_ID}|out`, {
        materialId: FARM_STATION_TOOLS_MATERIAL_ID,
        rate: stats.outputRateGs,
        dir: 'out',
      });
      return reconcilePorts(nodes, edges, procNode, desired, {
        processId: FARM_STATION_PROCESS_ID,
        recipeIds: [FARM_STATION_PROCESS_ID],
        recipeOrder: undefined,
        farmStation: normalized,
      });
    }, true);
    if (!updated.updated) return;
    set({ nodes: updated.graph.nodes, edges: updated.graph.edges });
    get().solve();
  },

  setManualWorkConfig: (procNodeId, config) => {
    const { nodes, edges } = get();
    const updated = updateGraphContainingNode(nodes, edges, procNodeId, ({ nodes, edges }) => {
      const procNode = nodes.find((node) => node.id === procNodeId);
      if (!procNode || procNode.data.kind !== 'process') return { nodes, edges };
      const pd = procNode.data as ProcessNodeData;
      const proc = processById.get(pd.processId);
      if (!proc || (!manualWorkProfileOf(proc.entityId) && proc.id !== OXYLITE_REFINERY_RECIPE_ID && !automaticBatchSupportOf(proc))) return { nodes, edges };
      const normalized = normalizeManualWorkConfig(proc.entityId, { ...(pd.manualWork ?? {}), ...config });
      const automatic = automaticBatchSupportOf(proc);
      if (automatic && config.fabricatorSupport === undefined) return { nodes, edges };
      const manualWork = automatic
        ? (normalized.fabricatorSupport ? { fabricatorSupport: true } : undefined)
        : normalized;
      const nextData: ProcessNodeData = { ...pd, manualWork };
      return reconcilePorts(nodes, edges, procNode, desiredManualWorkPorts(nextData, normalized), { manualWork });
    }, true);
    if (!updated.updated) return;
    set({ nodes: updated.graph.nodes, edges: updated.graph.edges });
    get().solve();
  },

  setLiquidTepidizerConfig: (procNodeId, config) => {
    const { nodes, edges } = get();
    const updated = updateGraphContainingNode(nodes, edges, procNodeId, ({ nodes, edges }) => {
      const procNode = nodes.find((n) => n.id === procNodeId);
      if (!procNode || procNode.data.kind !== 'process') return { nodes, edges };
      const pd = procNode.data as ProcessNodeData;
      const proc = processById.get(pd.processId);
      if (proc?.entityId !== 'LiquidHeater') return { nodes, edges };
      const cfg = normalizeLiquidTepidizerNodeConfig({ ...(pd.liquidTepidizer ?? {}), ...config });
      return reconcilePorts(nodes, edges, procNode, desiredLiquidTepidizerPorts(cfg), {
        recipeIds: [pd.processId],
        liquidTepidizer: cfg,
      });
    });
    if (!updated.updated) return;
    set({ nodes: updated.graph.nodes, edges: updated.graph.edges });
    get().solve();
  },

  setHeatTransferConfig: (procNodeId, config) => {
    const { nodes, edges } = get();
    const updated = updateGraphContainingNode(nodes, edges, procNodeId, ({ nodes, edges }) => {
      const procNode = nodes.find((n) => n.id === procNodeId);
      if (!procNode || procNode.data.kind !== 'process') return { nodes, edges };
      const pd = procNode.data as ProcessNodeData;
      const proc = processById.get(pd.processId);
      if (!isThermalConditionerEntityId(proc?.entityId)) return { nodes, edges };
      const cfg = normalizeHeatTransferNodeConfig({ ...(pd.heatTransfer ?? {}), ...config }, proc.entityId);
      const ports = heatTransferNodePorts(cfg, proc.entityId);
      const desired = new Map<string, { materialId: string; rate: number; dir: 'in' | 'out'; edgeData?: Record<string, unknown> }>();
      for (const p of ports.inputs) desired.set(`${p.materialId}|in`, {
        materialId: p.materialId,
        rate: p.rate,
        dir: 'in',
        edgeData: p.materialId === 'Heat' ? { thermalSide: '冷端吸热' } : undefined,
      });
      for (const p of ports.outputs) desired.set(`${p.materialId}|out`, {
        materialId: p.materialId,
        rate: p.rate,
        dir: 'out',
        edgeData: p.materialId === 'Heat' ? { thermalSide: '热端放热' } : undefined,
      });
      const next = reconcilePorts(nodes, edges, procNode, desired, { heatTransfer: cfg });
      return { nodes: next.nodes, edges: next.edges };
    });
    if (!updated.updated) return;
    set({ nodes: updated.graph.nodes, edges: updated.graph.edges });
    get().solve();
  },

  setTemperatureChangeConfig: (procNodeId, config) => {
    const { nodes, edges } = get();
    const updated = updateGraphContainingNode(nodes, edges, procNodeId, ({ nodes, edges }) => {
      const procNode = nodes.find((n) => n.id === procNodeId);
      if (!procNode || procNode.data.kind !== 'process') return { nodes, edges };
      const pd = procNode.data as ProcessNodeData;
      const proc = processById.get(pd.processId);
      if (!isTemperatureChangeProcessId(proc?.id)) return { nodes, edges };
      if (temperatureChangeProcessDirection(pd.processId) !== 'legacy') {
        const normalized = normalizeTemperatureChangeNodeConfig({
          ...(pd.temperatureChange ?? {}),
          ...config,
          materialId: config.materialId ?? pd.temperatureChange?.materialId,
        });
        const cfg: TemperatureChangeNodeConfig = {
          materialId: normalized.materialId,
          heatMode: normalized.heatMode,
        };
        const next = reconcilePorts(
          nodes,
          edges,
          procNode,
          desiredTemperatureChangePorts(cfg, pd.processId),
          { temperatureChange: cfg },
        );
        return { nodes: next.nodes, edges: next.edges };
      }
      const hasConfigFromTemp = Object.prototype.hasOwnProperty.call(config, 'fromC') || Object.prototype.hasOwnProperty.call(config, 'fromCMode') || Object.prototype.hasOwnProperty.call(config, 'materialId');
      const hasConfigToTemp = Object.prototype.hasOwnProperty.call(config, 'toC') || Object.prototype.hasOwnProperty.call(config, 'toCMode') || Object.prototype.hasOwnProperty.call(config, 'materialId');
      const rawCfg: TemperatureChangeNodeConfig = {
        ...(pd.temperatureChange ?? {}),
        ...config,
        ...(hasConfigFromTemp ? { fromTempEditedAt: nextTemperatureEditVersion() } : {}),
        ...(hasConfigToTemp ? { toTempEditedAt: nextTemperatureEditVersion() } : {}),
      };
      if (Object.prototype.hasOwnProperty.call(config, 'fromC') && !Number.isFinite(config.fromC)) delete rawCfg.fromC;
      if (Object.prototype.hasOwnProperty.call(config, 'toC') && !Number.isFinite(config.toC)) delete rawCfg.toC;
      const normalized = normalizeTemperatureChangeNodeConfig(rawCfg);
      const requestedCfg: TemperatureChangeNodeConfig = { ...rawCfg, materialId: normalized.materialId };
      const inputEdge = edges.find((e) => e.target === procNodeId && materialIdOfNode(nodes, e.source) === requestedCfg.materialId);
      const outputEdges = edges.filter((e) => e.source === procNodeId && materialIdOfNode(nodes, e.target) !== 'Heat');
      const lockedFromC = inputEdge ? fixedProducerEdgeTemperatureC(nodes, edges, inputEdge.source, procNodeId) : undefined;
      const producerFromC = inputEdge ? producerEdgeTemperatureC(nodes, edges, inputEdge.source, procNodeId) : undefined;
      let baseNodes = nodes;
      if (normalized.heatMode !== 'ignore') {
        if (inputEdge && lockedFromC == null && normalized.fromCMode === 'fromHeat') {
          baseNodes = setMaterialSolveTemperature(baseNodes, inputEdge.source, normalized.heatSide, normalized.fromTempEditedAt, true);
        } else if (inputEdge && lockedFromC == null && hasTemperatureChangeFromC(requestedCfg)) {
          baseNodes = setMaterialDefaultTemperature(baseNodes, inputEdge.source, normalized.fromC, 'temperature-change', normalized.fromTempEditedAt);
        }
        if (normalized.toCMode === 'fromHeat') {
          for (const outputEdge of outputEdges) baseNodes = setMaterialSolveTemperature(baseNodes, outputEdge.target, normalized.heatSide, normalized.toTempEditedAt, true);
        } else if (hasTemperatureChangeToC(requestedCfg)) {
          for (const outputEdge of outputEdges) baseNodes = setMaterialDefaultTemperature(baseNodes, outputEdge.target, normalized.toC, 'temperature-change', normalized.toTempEditedAt);
        }
      }
      const inputUserFixedC = inputEdge ? materialFixedTemperatureC(baseNodes, inputEdge.source) : undefined;
      const inputDefaultC = inputEdge ? materialDefaultTemperatureC(baseNodes, inputEdge.source) : undefined;
      const outputFixedC = outputEdges.map((edge) => materialConfiguredTemperatureC(baseNodes, edge.target)).find((value) => value != null);
      const cfg: TemperatureChangeNodeConfig = {
        ...requestedCfg,
        heatMode: normalized.heatMode,
        fromCMode: normalized.fromCMode,
        toCMode: normalized.toCMode,
      };
      if (lockedFromC != null) {
        cfg.fromC = lockedFromC;
        cfg.fromCMode = 'manual';
      } else if (normalized.fromCMode === 'fromHeat') {
        cfg.fromCMode = 'fromHeat';
        delete cfg.fromC;
      } else if (hasConfigFromTemp && hasTemperatureChangeFromC(requestedCfg)) cfg.fromC = normalized.fromC;
      else if (inputUserFixedC != null) cfg.fromC = inputUserFixedC;
      else if (inputDefaultC != null) cfg.fromC = inputDefaultC;
      else if (producerFromC != null) cfg.fromC = producerFromC;
      else if (hasTemperatureChangeFromC(requestedCfg)) cfg.fromC = normalized.fromC;
      else delete cfg.fromC;
      if (normalized.toCMode === 'fromHeat') {
        cfg.toCMode = 'fromHeat';
        delete cfg.toC;
      } else if (hasConfigToTemp && hasTemperatureChangeToC(requestedCfg)) cfg.toC = normalized.toC;
      else if (outputFixedC != null) cfg.toC = outputFixedC;
      else if (hasTemperatureChangeToC(requestedCfg)) cfg.toC = normalized.toC;
      else delete cfg.toC;
      const next = reconcilePorts(baseNodes, edges, procNode, desiredTemperatureChangePorts(cfg), { temperatureChange: cfg });
      let nextNodes = next.nodes;
      const nextInputEdge = next.edges.find((e) => e.target === procNodeId && materialIdOfNode(nextNodes, e.source) === cfg.materialId);
      const nextOutputEdges = next.edges.filter((e) => e.source === procNodeId && materialIdOfNode(nextNodes, e.target) !== 'Heat');
      const normalizedCfg = normalizeTemperatureChangeNodeConfig(cfg);
      if (normalizedCfg.heatMode !== 'ignore') {
        if (nextInputEdge && normalizedCfg.fromCMode === 'fromHeat') {
          nextNodes = setMaterialSolveTemperature(nextNodes, nextInputEdge.source, normalizedCfg.heatSide, normalizedCfg.fromTempEditedAt, true);
        } else if (nextInputEdge && hasTemperatureChangeFromC(cfg)) {
          nextNodes = setMaterialDefaultTemperature(nextNodes, nextInputEdge.source, normalizedCfg.fromC, 'temperature-change', normalizedCfg.fromTempEditedAt);
        }
        if (normalizedCfg.toCMode === 'fromHeat') {
          for (const nextOutputEdge of nextOutputEdges) {
            nextNodes = setMaterialSolveTemperature(nextNodes, nextOutputEdge.target, normalizedCfg.heatSide, normalizedCfg.toTempEditedAt, true);
          }
        } else if (hasTemperatureChangeToC(cfg)) {
          for (const nextOutputEdge of nextOutputEdges) {
            nextNodes = setMaterialDefaultTemperature(nextNodes, nextOutputEdge.target, normalizedCfg.toC, 'temperature-change', normalizedCfg.toTempEditedAt);
          }
        }
      }
      return { nodes: nextNodes, edges: next.edges };
    });
    if (!updated.updated) return;
    set({ nodes: updated.graph.nodes, edges: updated.graph.edges });
    get().solve();
  },

  setTransitionConfig: (procNodeId, config) => {
    const { nodes, edges } = get();
    const updated = updateGraphContainingNode(nodes, edges, procNodeId, ({ nodes, edges }) => {
      const procNode = nodes.find((n) => n.id === procNodeId);
      if (!procNode || procNode.data.kind !== 'process') return { nodes, edges };
      const pd = procNode.data as ProcessNodeData;
      const proc = processById.get(pd.processId);
      if (proc?.kind !== 'transition') return { nodes, edges };
      const stampFromTemp = (Object.prototype.hasOwnProperty.call(config, 'fromC') && Number.isFinite(config.fromC))
        || Object.prototype.hasOwnProperty.call(config, 'fromCMode');
      const stampPhaseTemp = (Object.prototype.hasOwnProperty.call(config, 'phaseC') && Number.isFinite(config.phaseC))
        || Object.prototype.hasOwnProperty.call(config, 'phaseCMode');
      const requestedCfg: TransitionNodeConfig = {
        ...(pd.transition ?? {}),
        ...config,
        ...(stampFromTemp ? { fromTempEditedAt: nextTemperatureEditVersion() } : {}),
        ...(stampPhaseTemp ? { phaseTempEditedAt: nextTemperatureEditVersion() } : {}),
      };
      if (Object.prototype.hasOwnProperty.call(config, 'fromC') && !Number.isFinite(config.fromC)) {
        delete requestedCfg.fromC;
        delete requestedCfg.fromTempEditedAt;
      }
      if (Object.prototype.hasOwnProperty.call(config, 'phaseC') && !Number.isFinite(config.phaseC)) {
        delete requestedCfg.phaseC;
        delete requestedCfg.phaseTempEditedAt;
      }
      const inputMaterialId = proc.inputs[0]?.materialId;
      const inputEdge = inputMaterialId
        ? edges.find((e) => e.target === procNodeId && materialIdOfNode(nodes, e.source) === inputMaterialId)
        : undefined;
      const lockedFromC = inputEdge ? fixedProducerEdgeTemperatureC(nodes, edges, inputEdge.source, procNodeId) : undefined;
      const producerFromC = inputEdge ? producerEdgeTemperatureC(nodes, edges, inputEdge.source, procNodeId) : undefined;
      let baseNodes = nodes;
      const requestedNormalized = normalizeTransitionNodeConfig(proc.id, requestedCfg);
      if (requestedNormalized.heatMode !== 'ignore') {
        if (inputEdge && lockedFromC == null && requestedNormalized.fromCMode === 'fromHeat') {
          baseNodes = setMaterialSolveTemperature(baseNodes, inputEdge.source, 'input', requestedNormalized.fromTempEditedAt);
        } else if (inputEdge && lockedFromC == null && hasTransitionFromC(requestedCfg)) {
          baseNodes = setMaterialDefaultTemperature(baseNodes, inputEdge.source, requestedNormalized.fromC, 'transition', requestedNormalized.fromTempEditedAt);
        }
      }
      const inputUserFixedC = inputEdge ? materialFixedTemperatureC(baseNodes, inputEdge.source) : undefined;
      const inputDefaultC = inputEdge ? materialDefaultTemperatureC(baseNodes, inputEdge.source) : undefined;
      const cfg: TransitionNodeConfig = {
        ...requestedCfg,
        heatMode: requestedNormalized.heatMode,
        fromCMode: requestedNormalized.fromCMode,
        phaseCMode: requestedNormalized.phaseCMode,
      };
      if (lockedFromC != null) {
        cfg.fromC = lockedFromC;
        cfg.fromCMode = 'manual';
      } else if (requestedNormalized.fromCMode === 'fromHeat') {
        cfg.fromCMode = 'fromHeat';
      } else if (stampFromTemp && hasTransitionFromC(requestedCfg)) cfg.fromC = requestedNormalized.fromC;
      else if (hasTransitionFromC(requestedCfg)) cfg.fromC = requestedNormalized.fromC;
      else if (inputUserFixedC != null) cfg.fromC = inputUserFixedC;
      else if (inputDefaultC != null) cfg.fromC = inputDefaultC;
      else if (producerFromC != null) cfg.fromC = producerFromC;
      else delete cfg.fromC;
      const next = reconcilePorts(baseNodes, edges, procNode, desiredTransitionPorts(proc, cfg), {
        transition: cfg,
        recipeIds: [proc.id],
      });
      let nextNodes = next.nodes;
      const normalized = normalizeTransitionNodeConfig(proc.id, cfg);
      if (normalized.heatMode !== 'ignore') {
        if (normalized.phaseCMode === 'fromHeat') {
          for (const edge of next.edges) {
            if (edge.source !== procNodeId) continue;
            const mid = materialIdOfNode(nextNodes, edge.target);
            if (!mid || mid === 'Heat') continue;
            nextNodes = setMaterialSolveTemperature(nextNodes, edge.target, 'input', normalized.phaseTempEditedAt);
          }
        } else if (hasEffectiveTransitionPhaseC(proc.id, cfg)) {
          for (const edge of next.edges) {
            if (edge.source !== procNodeId) continue;
            const mid = materialIdOfNode(nextNodes, edge.target);
            if (!mid || mid === 'Heat') continue;
            nextNodes = setMaterialDefaultTemperature(nextNodes, edge.target, normalized.phaseC, 'transition', normalized.phaseTempEditedAt);
          }
        }
      }
      return { nodes: nextNodes, edges: next.edges };
    });
    if (!updated.updated) return;
    set({ nodes: updated.graph.nodes, edges: updated.graph.edges });
    get().solve();
  },

  setCritterConfig: (procNodeId, config) => {
    const { nodes, edges } = get();
    const updated = updateGraphContainingNode(nodes, edges, procNodeId, ({ nodes, edges }) => {
      const procNode = nodes.find((n) => n.id === procNodeId);
      if (!procNode || procNode.data.kind !== 'process') return { nodes, edges };
      const proc = processById.get((procNode.data as ProcessNodeData).processId);
      if (!proc || proc.kind !== 'critter') return { nodes, edges };
      const { temperature: _updatedTemperature, ...ranching } = config;
      const savedTemperature = procNode.data.critter?.temperature;
      config = { ...ranching,
        ...(savedTemperature ? { temperature: savedTemperature } : {}),
        eggChanceOverrides: normalizedCritterEggOverrides(proc.entityId, ranching),
      };

      // 目标端口(每只 g/s)：key=`materialId|dir`（蛋只出净额，余蛋走 out、缺蛋走 in，不会同物质双向）。
      // 增删/更新食物·产物·蛋·肉的物质边 → 通用对账 reconcilePorts(与仿生人/植物同一套)。
      const ports = critterPorts(proc.entityId, config);
      const desired = new Map<string, { materialId: string; rate: number; dir: 'in' | 'out' }>();
      for (const p of ports.inputs) desired.set(`${p.materialId}|in`, { materialId: p.materialId, rate: p.rate, dir: 'in' });
      for (const p of ports.outputs) desired.set(`${p.materialId}|out`, { materialId: p.materialId, rate: p.rate, dir: 'out' });

      const next = reconcilePorts(nodes, edges, procNode, desired, { critter: config });
      return { nodes: next.nodes, edges: next.edges };
    });
    if (!updated.updated) return;
    set({ nodes: updated.graph.nodes, edges: updated.graph.edges });
    get().solve();
  },

  // 植物种植配置（对标 setCritterConfig）：按 plantPorts 算出每株各端口 → 增删/更新浇水·施肥·作物·副产·种子·外壳边。
  setPlantConfig: (procNodeId, config) => {
    const { nodes, edges } = get();
    const updated = updateGraphContainingNode(nodes, edges, procNodeId, ({ nodes, edges }) => {
      const procNode = nodes.find((n) => n.id === procNodeId);
      if (!procNode || procNode.data.kind !== 'process') return { nodes, edges };
      const proc = processById.get((procNode.data as ProcessNodeData).processId);
      if (!proc || proc.kind !== 'plant') return { nodes, edges };
      const harvestMode = plantHarvestModeOf(proc.entityId, config);
      const { temperature: _updatedTemperature, ...cultivation } = config;
      const savedTemperature = procNode.data.plant?.temperature;
      const normalizedConfig: PlantConfig = {
        ...cultivation,
        ...(savedTemperature ? { temperature: savedTemperature } : {}),
        harvestMode,
        mutation: plantAllowsMutation(proc.entityId) ? config.mutation : null,
        farmStation: plantAllowsFarmStationForConfig(proc.entityId, config) ? config.farmStation : false,
        pollination: normalizePlantPollination(proc.entityId, config.pollination),
        ...(isOxyCoralPlant(proc.entityId) ? {
          output: 'crop',
          farmStation: false,
          considerSeeds: false,
          considerShell: false,
          oxyCoralLitFraction: normalizeOxyCoralLitFraction(config.oxyCoralLitFraction),
        } : {}),
        ...(isWheezewortPlant(proc.entityId) ? { output: 'crop', farmStation: false, considerSeeds: false, considerShell: false, mutation: null, pollination: null } : {}),
        ...(isSpaceTreePlant(proc.entityId) ? { output: 'crop', considerSeeds: false, considerShell: false, pollination: null } : {}),
        ...(isVineMotherPlant(proc.entityId) ? {
          output: 'crop',
          mutation: null,
          vineBranches: clampVineBranches(config.vineBranches),
          vineMode: harvestMode === 'natural' ? 'drop' : 'harvest',
        } : {}),
        ...(isSeaTreePlant(proc.entityId) ? {
          seaTreeMode: harvestMode === 'natural' ? 'release' : 'harvest',
        } : {}),
        ...(proc.entityId === 'ButterflyPlant' ? { output: 'crop', considerSeeds: false } : {}),
      };
      delete normalizedConfig.pollinationCoverage;
      delete normalizedConfig.considerPollinator;

      // 照料与其它投入一样都是普通资源端口；来源由资源节点候选统一选择。
      const plantConfig = normalizeMimikaLifecycleConfig(proc.entityId, normalizedConfig);
      const recon = reconcilePorts(nodes, edges, procNode, desiredPlantPorts(proc, plantConfig), { plant: plantConfig });
      let newNodes = recon.nodes;
      let newEdges = recon.edges;
      const scope = recon.scope; // 本系统(连通分量)+ 新建物质节点

      // 刷新本系统内由本植物供给的「自然掉落」驱动边比例 R（增速/野生/变异会改 R；生长度模式才有意义）。
      {
        const dropR = naturalDropRatio(proc.entityId, plantConfig);
        newEdges = newEdges.map((e) => {
          const drv = (e.data as { driver?: { naturalDrop?: { plantId: string } } })?.driver;
          if (drv?.naturalDrop?.plantId !== proc.entityId) return e;
          const srcOk = newNodes.some((n) => n.id === e.source && n.data.kind === 'material'
            && (n.data as MaterialNodeData).materialId === proc.entityId && scope.has(n.id));
          return srcOk ? { ...e, data: { ...(e.data as object), driver: { ...drv, ratio: dropR } } } : e;
        });
      }

      return { nodes: newNodes, edges: newEdges };
    });
    if (!updated.updated) return;
    set({ nodes: updated.graph.nodes, edges: updated.graph.edges });
    get().solve();
  },

  setSapTreeConfig: (procNodeId, config) => {
    const { nodes, edges } = get();
    const updated = updateGraphContainingNode(nodes, edges, procNodeId, ({ nodes, edges }) => {
      const procNode = nodes.find((n) => n.id === procNodeId);
      if (!procNode || procNode.data.kind !== 'process') return { nodes, edges };
      const proc = processById.get((procNode.data as ProcessNodeData).processId);
      if (proc?.entityId !== SAP_TREE_ID) return { nodes, edges };
      const selected = sapTreePorts(config).meta.selectedFoodIds;
      const foodIds = selected.length ? selected : sapTreePorts(DEFAULT_SAP_TREE_CONFIG).meta.selectedFoodIds;
      const normalized: SapTreeConfig = {
        foodIds,
      };
      const next = reconcilePorts(nodes, edges, procNode, desiredSapTreePorts(normalized), {
        sapTree: normalized,
        count: 1,
        pinned: true,
        recipeIds: [proc.id],
      });
      return { nodes: next.nodes, edges: next.edges };
    });
    if (!updated.updated) return;
    set({ nodes: updated.graph.nodes, edges: updated.graph.edges });
    get().solve();
  },

  switchCritterEntity: (procNodeId, morphEntityId) => {
    const { nodes } = get();
    const node = findNodeDeep(nodes, procNodeId);
    if (!node || node.data.kind !== 'process') return;
    const pd = node.data as ProcessNodeData;
    const cur = processById.get(pd.processId);
    if (!cur || cur.kind !== 'critter') return;
    // 选目标变体的代表过程：优先同主食(c:变体:食物)，否则该变体首个过程。
    const food = pd.critter ? critterFoodIds(pd.critter)[0] : undefined;
    const cands = [...processById.values()].filter((p) => p.kind === 'critter' && p.entityId === morphEntityId);
    const target = (food && cands.find((p) => p.id === `c:${morphEntityId}:${food}`)) || cands[0];
    if (!target) return;
    // 换身份(processId/recipeIds) → 保留原配置(台数另存于 count，食物沿用) → 重算端口。
    set({ nodes: mapNodesDeep(get().nodes, (n) => (n.id === procNodeId ? { ...n, data: { ...pd, processId: target.id, recipeIds: [target.id] } } : n)) });
    get().setCritterConfig(procNodeId, { ...(pd.critter as CritterConfig) });
  },

  solve: () => {
    if (get().solveStatus === 'running') {
      solveRequestSequence += 1;
      cancelSolveGraphWorker();
      setWithoutHistory({ solveStatus: 'idle' });
    }
    if (!get().autoSolve) {
      if (autoSolveTimer != null) clearTimeout(autoSolveTimer);
      autoSolveTimer = null;
      const nodes = get().nodes;
      setWithoutHistory({
        ...pendingSolveDerivedState(nodes),
        solveDirty: nodes.length > 0,
        solveStatus: 'idle',
        inspectedEdge: null,
        notice: clearIntegerSearchIncompleteNotice(get().notice),
      });
      return;
    }
    // 自动模式把同一次输入/拖条产生的连续配置写入合并，避免输入第一个字符后立刻锁住表单。
    if (
      typeof window !== 'undefined'
      && typeof Worker !== 'undefined'
      && typeof window.setTimeout === 'function'
    ) {
      if (autoSolveTimer != null) clearTimeout(autoSolveTimer);
      setWithoutHistory({
        solveDirty: get().nodes.length > 0,
        solveStatus: 'queued',
        solveIncomplete: null,
        notice: clearIntegerSearchIncompleteNotice(get().notice),
      });
      autoSolveTimer = window.setTimeout(() => {
        autoSolveTimer = null;
        if (get().autoSolve && get().solveStatus === 'queued') get().calculateNow();
      }, 240);
      return;
    }
    get().calculateNow();
  },

  setAutoSolve: (enabled) => {
    if (get().autoSolve === enabled) return;
    if (!enabled && (get().solveStatus === 'running' || get().solveStatus === 'queued')) {
      solveRequestSequence += 1;
      if (autoSolveTimer != null) clearTimeout(autoSolveTimer);
      autoSolveTimer = null;
      cancelSolveGraphWorker();
      setWithoutHistory({
        autoSolve: false,
        solveStatus: 'idle',
        solveDirty: get().nodes.length > 0,
        notice: clearIntegerSearchIncompleteNotice(get().notice),
      });
      return;
    }
    setWithoutHistory({ autoSolve: enabled });
    if (enabled && get().solveDirty) get().calculateNow();
  },

  setShowAutoSolveControl: (visible) => setWithoutHistory({ showAutoSolveControl: visible }),
  setShowUsageHints: (visible) => setWithoutHistory({ showUsageHints: visible }),

  calculateNow: (options = {}) => {
    if (get().solveStatus === 'running') return;
    const requestId = ++solveRequestSequence;
    if (autoSolveTimer != null) clearTimeout(autoSolveTimer);
    autoSolveTimer = null;
    const sourceView = projectSystemGraph(get().sourceGraph);
    const sourceNodes = sourceView.nodes as AppNode[];
    const sourceEdges = sourceView.edges;
    const inputKey = solveInputKey(get().sourceGraph);
    const commitSolved = (solved: SolveGraphResult) => {
      // Also guard callers that update the source through the low-level store
      // API. A request id alone does not prove the authored model is unchanged.
      if (inputKey !== solveInputKey(get().sourceGraph)) {
        setWithoutHistory({ solveStatus: 'idle', solveDirty: get().nodes.length > 0 });
        if (get().autoSolve) get().solve();
        return;
      }
      // 增量统计只用于 Worker 性能回归，不能成为持久化画布状态的一部分。
      const solvedState = { ...solved };
      delete solvedState.incrementalSolve;
      const current = get();
      const nodes = mergeSolvedNodeUiState(solved.nodes, current.nodes);
      const edges = mergeSolvedEdgeUiState(solved.edges, current.edges);
      // Worker 可能在动态温度/相态端口重建时分配新 id；主线程随后新增节点前必须越过它们。
      bumpIdCounterFrom(nodes, edges);
      const incomplete = solved.solveIncomplete;
      const topologyBlocked = solved.diagnostics.some((diagnostic) => (
        diagnostic.blocking && diagnostic.source === 'topology'
      ));
      const inspectedEdge = current.inspectedEdge;
      const located = inspectedEdge ? locateGraphAtPath(nodes, edges, inspectedEdge) : null;
      const inspectionStillExists = !!(
        inspectedEdge
        && located?.ok
        && located.location.edges.some((edge) => edge.id === inspectedEdge.edgeId)
      );
      setWithoutHistory({
        ...solvedState,
        nodes,
        edges,
        // A topology-blocked result deliberately contains no calculated values.
        // Keep the visual pending mask so stale edge labels/counts cannot look
        // authoritative while the user repairs the graph.
        solveDirty: (incomplete != null || topologyBlocked) && nodes.length > 0,
        solveStatus: 'idle',
        inspectedEdge: inspectionStillExists ? inspectedEdge : null,
        notice: incomplete
          ? integerSearchIncompleteNotice(incomplete.nodeBudget)
          : clearIntegerSearchIncompleteNotice(current.notice),
      });
    };

    // Node/无 Worker 的回归环境保持同步语义；真实浏览器把完整求解移到独立线程。
    if (typeof window === 'undefined' || typeof Worker === 'undefined') {
      commitSolved(solveGraph(sourceNodes, sourceEdges, options));
      return;
    }

    setWithoutHistory({
      solveStatus: 'running',
      solveDirty: sourceNodes.length > 0,
      solveIncomplete: null,
      notice: clearIntegerSearchIncompleteNotice(get().notice),
    });
    try {
      void solveGraphInWorker(sourceNodes, sourceEdges, options).then((solved) => {
        if (requestId !== solveRequestSequence) return;
        commitSolved(solved);
      }).catch((error: unknown) => {
        if (requestId !== solveRequestSequence || error instanceof SolveGraphWorkerCancelledError) return;
        setWithoutHistory({ solveStatus: 'idle', solveDirty: get().nodes.length > 0 });
        setWithoutHistory({ notice: runtimeT('interaction', 'store.calculationFailed', '计算失败：{{error}}', { error: error instanceof Error ? error.message : String(error) }) });
      });
    } catch (error) {
      if (requestId !== solveRequestSequence) return;
      setWithoutHistory({
        solveStatus: 'idle',
        solveDirty: get().nodes.length > 0,
        notice: runtimeT('interaction', 'store.calculationStartFailed', '无法启动后台计算：{{error}}', { error: error instanceof Error ? error.message : String(error) }),
      });
    }
  },

  exportCanvas: () => {
    const s = get();
    const source = snapshotSystemGraph(s.sourceGraph);
    return JSON.stringify({
      format: CANVAS_FILE_FORMAT,
      version: CANVAS_FILE_VERSION,
      nodes: source.nodes,
      edges: source.edges,
      moduleLabels: s.moduleLabels,
    }, (_key, value) => value?.kind === 'process' ? withoutLegacyBuildingMode(value) : value, 2);
  },
  importCanvas: (text) => {
    const doc = decodeCanvasDocument(text);
    const removedLegacyInterfaces = countLegacyInterfaceNodes(doc.nodes);
    let imported = sanitizeGraphBundle(doc.nodes, doc.edges);
    const evidenceBound = bindMissingCalculationEvidenceRefs(imported.nodes, imported.edges);
    imported = {
      nodes: canonicalizeTemperatureVariablesByName([...evidenceBound.nodes] as AppNode[]),
      edges: [...evidenceBound.edges],
    };
    const autoSolve = get().autoSolve;
    // 只有新文件完整通过校验后才取消旧任务；失败导入不能改变当前画布的计算状态。
    solveRequestSequence += 1;
    if (autoSolveTimer != null) clearTimeout(autoSolveTimer);
    autoSolveTimer = null;
    cancelSolveGraphWorker();
    const nextGraph = {
      nodes: imported.nodes,
      edges: imported.edges,
      ...pendingSolveDerivedState(imported.nodes),
      solveDirty: imported.nodes.length > 0,
      solveStatus: 'idle' as const,
    };
    bumpIdCounterFrom(nextGraph.nodes, nextGraph.edges);
    // 解码、结构校验、规范化与证据绑定全部成功后才提交源图；派生结果随后在 Worker 中计算。
    // 导入校验任一步抛错都不会覆盖当前画布或 localStorage。
    set({
      ...nextGraph,
      moduleLabels: doc.moduleLabels,
      previewGroup: null,
      diagnosticFocus: null,
      inspectedEdge: null,
      notice: clearIntegerSearchIncompleteNotice(get().notice),
      ...(legacyInterfaceMigrationNotice(removedLegacyInterfaces)
        ? { notice: legacyInterfaceMigrationNotice(removedLegacyInterfaces) }
        : {}),
      ...(transportMigrationNotice(doc.migration) ? { notice: transportMigrationNotice(doc.migration) } : {}),
      ...(doc.calculationMigration?.retiredUseNodeIds.length ? { notice: runtimeT('interaction', 'store.surplusMigrated',
        '原“继续利用”已恢复按连接计算；需要处理完来料时，请在物料上选择“全部处理”。') } : {}),
      ...(doc.calculationMigration?.retiredCapNodeIds?.length ? { notice: runtimeT('interaction', 'store.buildingModeMigrated',
        '已取消运行上限：原数量现在表示固定运行数量。清空数量可恢复自动计算。') } : {}),
    });
    if (autoSolve) get().calculateNow();
  },
  resetCanvas: () => {
    solveRequestSequence += 1;
    if (autoSolveTimer != null) clearTimeout(autoSolveTimer);
    autoSolveTimer = null;
    cancelSolveGraphWorker();
    set({ nodes: [], edges: [], moduleLabels: {}, balance: [], poolBalance: [], poolPorts: [], solveTrace: EMPTY_SOLVER_TRACE, conflict: null, diagnostics: [], undetermined: [], solveDirty: false, solveStatus: 'idle', solveIncomplete: null, previewGroup: null, diagnosticFocus: null, inspectedEdge: null, notice: clearIntegerSearchIncompleteNotice(get().notice) });
  },
  });
  },
  {
    name: CANVAS_PERSIST_KEY,
    storage: persistStorage,
    version: CANVAS_PERSIST_VERSION,
    skipHydration: true,
    // 只持久化源数据(nodes/edges);顺手清掉运行时 UI 标记(选中/拖拽中),免得刷新后误开详情面板或残留拖拽态。
    //  tool 不存 —— 它是瞬时操作模式,刷新后恒回默认拖手(否则卡在剪刀模式会让节点不能拖、令人困惑)。
    partialize: (s) => ({
      nodes: s.sourceGraph.nodes,
      edges: s.sourceGraph.edges,
      moduleLabels: s.moduleLabels,
      userSystemTemplates: s.userSystemTemplates.map((template) => ({
        ...template, schemaVersion: 7,
        graph: systemSourceFromView(template.graph.nodes, template.graph.edges),
      })),
      autoSolve: s.autoSolve,
      showAutoSolveControl: s.showAutoSolveControl,
      showUsageHints: s.showUsageHints,
    }),
    merge: (persisted, current) => {
      if (persisted == null) return current;
      const s = persisted as Partial<PersistedCanvasState> | undefined;
      const removedLegacyInterfaces = countLegacyInterfaceNodes(s?.nodes)
        + countLegacyInterfaceNodesInTemplates(s?.userSystemTemplates);
      // 本地缓存只允许在完整结构校验后，丢弃身份损坏的普通物质与相邻断边。
      // 折叠边界、方向、跨层 ID、视觉边或递归深度有误时仍由启动门整份清空。
      const repairedCache = repairSystemSourceCacheGraph(s?.nodes, s?.edges);
      const document = decodeCanvasDocument(JSON.stringify({
        format: CANVAS_FILE_FORMAT,
        version: CANVAS_FILE_VERSION,
        nodes: repairedCache.nodes,
        edges: repairedCache.edges,
        moduleLabels: s?.moduleLabels ?? {},
      }));
      const graph = sanitizeGraphBundle(document.nodes, document.edges);
      const evidenceBound = bindMissingCalculationEvidenceRefs(graph.nodes, graph.edges);
      const nodes = canonicalizeTemperatureVariablesByName([...evidenceBound.nodes] as AppNode[]);
      const edges = [...evidenceBound.edges];
      const autoSolve = s?.autoSolve ?? true;
      const showAutoSolveControl = s?.showAutoSolveControl ?? true;
      const showUsageHints = s?.showUsageHints ?? true;
      // 启动门只校验并恢复源图，不能在 persist merge 里同步跑整数搜索。
      // hydrate 完成后由 onRehydrateStorage 触发 calculateNow：浏览器走 Worker，Node 回归保持同步。
      const restored = {
        nodes,
        edges,
        sourceGraph: systemSourceFromView(nodes, edges),
        ...pendingSolveDerivedState(nodes),
        solveDirty: nodes.length > 0,
        solveStatus: 'idle' as const,
      };
      return {
        ...current,
        ...restored,
        autoSolve,
        showAutoSolveControl,
        showUsageHints,
        moduleLabels: document.moduleLabels,
        userSystemTemplates: sanitizeUserSystemTemplates(s?.userSystemTemplates),
        inspectedEdge: null,
        notice: clearIntegerSearchIncompleteNotice(current.notice),
        ...(legacyInterfaceMigrationNotice(removedLegacyInterfaces)
          ? { notice: legacyInterfaceMigrationNotice(removedLegacyInterfaces) }
          : {}),
        ...(transportMigrationNotice(s?.transportMigration) ? { notice: transportMigrationNotice(s?.transportMigration) } : {}),
        ...(s?.calculationMigration?.retiredCapNodeIds?.length ? { notice: runtimeT('interaction', 'store.buildingModeMigrated',
          '已取消运行上限：原数量现在表示固定运行数量。清空数量可恢复自动计算。') } : {}),
      };
    },
    migrate: (persisted: unknown, version: number): PersistedCanvasState => {
      const fileVersion = canvasFileVersionForPersist(version);
      if (fileVersion != null && version !== CANVAS_PERSIST_VERSION) {
        const previous = persisted as PersistedCanvasState;
        const legacyFold = version === CANVAS_PERSIST_LEGACY_FOLD_VERSION;
        const repaired = legacyFold
          ? repairRecoverableCanvasCacheGraph(previous.nodes, previous.edges)
          : repairSystemSourceCacheGraph(previous.nodes, previous.edges);
        const migrated = decodeCanvasDocument(JSON.stringify({
          format: CANVAS_FILE_FORMAT,
          version: fileVersion,
          ...repaired,
          moduleLabels: previous.moduleLabels ?? {},
        }));
        const source = systemSourceFromView(migrated.nodes as AppNode[], migrated.edges as Edge[]);
        return {
          ...previous, ...source,
          transportMigration: migrated.migration,
          calculationMigration: migrated.calculationMigration,
          userSystemTemplates: Array.isArray(previous.userSystemTemplates) ? previous.userSystemTemplates.map((raw) => {
            if (!raw || typeof raw !== 'object' || !('schemaVersion' in raw) || ![4, 5, 6].includes(raw.schemaVersion as number) || !('graph' in raw)) return raw;
            try {
              const template = raw as { graph: GraphBundle };
              const upgraded = decodeCanvasDocument(JSON.stringify({ format: CANVAS_FILE_FORMAT, version: fileVersion, ...template.graph }));
              return { ...raw, graph: systemSourceFromView(upgraded.nodes as AppNode[], upgraded.edges as Edge[]) };
            } catch {
              // A damaged personal template must not prevent recovery of the main canvas.
              // The normal template sanitizer will reject this entry independently.
              return undefined;
            }
          }) : [],
        } as unknown as PersistedCanvasState;
      }
      throw new Error(`不支持本地画布版本 v${version}，当前版本为 v${CANVAS_PERSIST_VERSION}`);
    },
    // merge 已在局部变量中完成校验与证据绑定；恢复回调顶高 ID，并在自动模式启动后台求解。
    // 任何异常都交给启动门清除活动缓存并回退为空状态，不能让坏数据进入渲染层。
    onRehydrateStorage: () => (state, error) => {
      if (error || !state) {
        persistenceHydrationError = error ?? new Error('本地画布恢复未返回状态');
        return;
      }
      try {
        bumpIdCounterFrom(state.nodes, state.edges);
        if (state.autoSolve && state.solveDirty) state.calculateNow();
      } catch (err) {
        persistenceHydrationError = err;
      }
    },
  },
));

// ── 动态计算图（驱动模型 + 推/拉松弛）─────────────────────────────────────
// 固定值都是「实体/边界的一个数」，靠它驱动整张图收敛：
//   · 驱动(fixedCount)：满载建筑(run) / 动物·复制人·植物(固定种群) / 泉 → 吞吐定死，
//     正推产出(供给)给下游、反推原料(需求)给上游。
//   · 上限(capacity)：建筑 cap 模式 → 被动封顶，被供给/需求驱动后 min(驱动,容量)。
//   · 边界节点：供给(外部注入)·需求(外部抽取)·平衡(自动吸收盈余/补给缺口=缓冲点)。
// 推/拉：默认按需拉动；供给驱动则正向吃满。下游优先(拉过的不被推覆盖)。平衡物质两侧都不传播(被吸收/补给)。
// 净流量：每物质 net = 产出 + 外部供给 − 消耗 − 外部需求。net>0 盈余，net<0 缺口(需外部补)。
// 欠定边的可行区间标签(按物质单位):有上界→「lo–hi」(下界 0 时仍写 0–hi);无上界→「≥lo」;无区间→空(纯虚线)
function fmtRange(r: { min: number; max: number } | undefined, materialId?: string): string {
  if (!r) return '';
  const word = flowUnitLabel(materialId);
  const lo = flowDisplayValue(materialId, r.min);
  if (!isFinite(r.max)) return `≥${lo} ${word}`;
  return `${lo}–${flowDisplayValue(materialId, r.max)} ${word}`;
}

function fmtThermalIntensity(rateKDTUPerSPerGs: number): string {
  const value = Math.abs(rateKDTUPerSPerGs);
  const rounded = value >= 0.01 ? Math.round(value * 1000) / 1000 : Math.round(value * 10000) / 10000;
  return `${rounded} MDTU/kg`;
}

function fmtThermalPortLabel(rateKDTUPerSPerGs: number, actualHeatKDTUPerS?: number): string {
  const unit = fmtThermalIntensity(rateKDTUPerSPerGs);
  if (actualHeatKDTUPerS == null || !Number.isFinite(actualHeatKDTUPerS) || Math.abs(actualHeatKDTUPerS) <= EPS) return unit;
  return flowLabel('Heat', Math.abs(actualHeatKDTUPerS));
}

export interface SolveGraphOptions {
  /** 整数分支搜索的确定性节点预算；默认由线性核控制，测试与后续性能策略可显式覆盖。 */
  maxIntegerSearchNodes?: number;
  /** 仅供求解器专项测试开启；线上画布默认不让 BigInt 精确证书阻断数值结果。 */
  exactVerification?: boolean;
}

export interface IncrementalComponentSolveTrace {
  inversePass: number;
  componentKey: string;
  driverIds: string[];
  materialIds: string[];
  cache: 'hit' | 'miss';
  /** 本轮真正送入线性/整数核心的 Driver 数；命中时为 0。 */
  solvedDriverCount: number;
  /** 本轮直接复用已完成结果的 Driver 数；未命中时为 0。 */
  reusedDriverCount: number;
  /** 为保持冷热求解预算语义一致，本分量实际消耗或命中后回放的节点数。 */
  integerBudgetCost: number;
  fallbackBudgetCost: number;
}

export interface IncrementalSolveStats {
  cacheHits: number;
  cacheMisses: number;
  solvedDriverCount: number;
  reusedDriverCount: number;
  components: IncrementalComponentSolveTrace[];
}

export interface SolveGraphRuntime {
  /** 复用投影后的独立分量核心结果。 */
  readonly componentCache: LinearComponentSolveCache<unknown>;
  readonly conflictDiagnosticCache?: LinearComponentSolveCache<{ diagnostics: AppDiagnostic[]; probeCost: number }>;
}

/**
 * 创建一次后台求解生命周期内共享的增量运行时。
 * 普通同步 solveGraph 默认不共享状态；浏览器 Worker 终止时缓存也随之销毁。
 */
export function createSolveGraphRuntime(maxCachedComponents = 64): SolveGraphRuntime {
  return { componentCache: createLinearComponentSolveCache<unknown>(maxCachedComponents),
    conflictDiagnosticCache: createLinearComponentSolveCache(maxCachedComponents) };
}

export type SolveGraphResult = Pick<AppState, 'nodes' | 'edges' | 'balance' | 'poolBalance' | 'poolPorts' | 'solveTrace' | 'conflict' | 'diagnostics' | 'undetermined' | 'solveIncomplete'> & {
  /** 仅用于性能回归与后台调试，提交到画布状态前会移除。 */
  incrementalSolve?: IncrementalSolveStats;
};

interface ThermalFeedbackState {
  /** 已执行的热需求反馈 LP 次数；首遍没有 feedback。 */
  iteration: number;
  /** 每个 Heat 账本的总热学需求。0 也是已确认结果，不等同于缺失。 */
  demands: ReadonlyMap<string, number>;
  /** 由首遍已确定的 thermalPending 放热边提供的固定 Heat 供给。 */
  supplies: ReadonlyMap<string, number>;
  /**
   * 首遍选中的外部热学供给边。后续反馈只重算这些边，避免刚被供给驱动起来的
   * 系统内部相变又反过来抵消供给，形成 0→运行→0 的反馈振荡。
   */
  supplyTermEdgeIds: ReadonlyMap<string, ReadonlySet<string>>;
}

const MAX_THERMAL_FEEDBACK_ITERATIONS = 2;

function topologyBlockedSolveResult(
  topologyIssues: readonly AmbiguousProcessPortIssue[],
  pendingGraph: Readonly<GraphBundle>,
): SolveGraphResult {
  const topologyDiagnostics = ambiguousProcessPortDiagnostics(topologyIssues);
  const nodeIds = Array.from(new Set(topologyDiagnostics.flatMap((diagnostic) => (
    diagnostic.subjects.map((subject) => subject.nodeId)
  ))));
  return {
    nodes: pendingGraph.nodes,
    edges: pendingGraph.edges,
    ...pendingSolveDerivedState(pendingGraph.nodes),
    solveTrace: { status: 'conflict', processes: {}, edges: {} },
    conflict: {
      nodeIds,
      messages: ['过程端口与物质连接存在歧义'],
    },
    diagnostics: topologyDiagnostics,
  };
}

export function solveGraph(
  nodes: AppNode[],
  edges: Edge[],
  options: SolveGraphOptions = {},
  runtime?: SolveGraphRuntime,
): SolveGraphResult {
  // Worker 拥有独立模块状态；任何 reconcilePorts 分配新端口前先同步输入图的最大 id。
  bumpIdCounterFrom(nodes, edges);
  const componentEvents: IncrementalComponentSolveTrace[] = [];
  // Directionless transport only comes from an ambiguous shared-node migration.
  // Keep the graph intact and require an explicit direction instead of guessing a route.
  const nodeIds = pendingTransportNodeIds(nodes);
  if (nodeIds.length > 0) {
    const pendingNodes = invalidateSolverDerivedNodeValues(nodes);
    return {
      nodes: pendingNodes,
      edges,
      ...pendingSolveDerivedState(pendingNodes),
      solveTrace: { status: 'conflict', processes: {}, edges: {} },
      conflict: { nodeIds, messages: ['运输节点尚未选择送入或取出方向'] },
      diagnostics: [{
        id: `topology.transport-direction-required:${nodeIds.join(':')}`,
        code: 'topology.transport-direction-required',
        source: 'topology', severity: 'error', blocking: true,
        subjects: nodeIds.map((nodeId) => ({ nodeId, role: 'cause' as const })),
        evidence: [], remedies: [],
      }],
    };
  }
  const result = solveGraphPass(nodes, edges, new Map(), 0, options, undefined, runtime, componentEvents);
  if (!runtime) return result;
  return {
    ...result,
    incrementalSolve: {
      cacheHits: componentEvents.filter((event) => event.cache === 'hit').length,
      cacheMisses: componentEvents.filter((event) => event.cache === 'miss').length,
      solvedDriverCount: componentEvents.reduce((sum, event) => sum + event.solvedDriverCount, 0),
      reusedDriverCount: componentEvents.reduce((sum, event) => sum + event.reusedDriverCount, 0),
      components: componentEvents,
    },
  };
}

function solveGraphPass(
  nodes: AppNode[],
  edges: Edge[],
  inverseSolutions: ReadonlyMap<string, InverseTemperatureSolution>,
  inversePass: number,
  options: SolveGraphOptions,
  pendingSource?: Readonly<{ nodes: AppNode[]; edges: Edge[] }>,
  runtime?: SolveGraphRuntime,
  componentEvents: IncrementalComponentSolveTrace[] = [],
  thermalFeedback?: ThermalFeedbackState,
): SolveGraphResult {
  const inputNodes = nodes;
  const inputEdges = edges;
  let normalizedTopologyPendingGraph: GraphBundle | undefined;
  const topologyPendingGraph = (): Readonly<GraphBundle> => {
    if (pendingSource) return pendingSource;
    // 拓扑门禁发生在任何端口同步之前；阻断结果只能清除旧求解数值，不能顺手
    // 补齐动态热学端口或改写用户提交的节点、连线结构。
    normalizedTopologyPendingGraph ??= {
      nodes: invalidateSolverDerivedNodeValues(inputNodes),
      edges: inputEdges,
    };
    return normalizedTopologyPendingGraph;
  };

  // 端口同步会为旧图补边或绑定主要元素。先在用户实际提交的拓扑上做门禁，
  // 否则一次“计算”可能悄悄改写问题图，使同一输入连续求解得到不同结果。
  const preflightGraph = flattenFoldSubgraphs(inputNodes, inputEdges);
  preflightGraph.edges = markRetiredBiologicalHeatEdges(preflightGraph.nodes, preflightGraph.edges);
  let preflightTopologyIssues = findAmbiguousProcessPorts(preflightGraph.nodes, preflightGraph.edges);
  if (preflightTopologyIssues.length === 0) {
    const preflightNodeById = new Map(preflightGraph.nodes.map((node) => [node.id, node] as const));
    const hasMultiElementItemPort = preflightGraph.edges.some((edge) => {
      if (isIgnoredLinearFlowEdge(edge)) return false;
      const source = preflightNodeById.get(edge.source);
      const target = preflightNodeById.get(edge.target);
      const material = source?.data.kind === 'material' && target?.data.kind === 'process'
        ? source
        : source?.data.kind === 'process' && target?.data.kind === 'material'
          ? target
          : undefined;
      return !!material && isMultiPrimaryElementItem((material.data as MaterialNodeData).materialId);
    });
    if (hasMultiElementItemPort) {
      preflightTopologyIssues = storeToLinear(preflightGraph.nodes, preflightGraph.edges, {
        autoSlackOpenEnds: true,
      }).topologyIssues;
    }
  }
  if (preflightTopologyIssues.length > 0) {
    return topologyBlockedSolveResult(preflightTopologyIssues, topologyPendingGraph());
  }

  ({ nodes, edges } = pruneIgnoredProcessPorts(nodes, edges));
  ({ nodes, edges } = syncSweetleEggChanceContext(nodes, edges));
  ({ nodes, edges } = syncFoldVisualEdges(nodes, edges));
  ({ nodes, edges } = syncSingleRecipeEdgeRates(nodes, edges));
  ({ nodes, edges } = syncManualWorkRecipePorts(nodes, edges));
  const sourceNodes = nodes;
  const sourceEdges = edges;
  // 温度反推会递归跑第二遍物料求解；若第二遍耗尽，必须回到首遍之前的用户源图，
  // 不能把第一遍刚推导出的温度/相变配置当作已完成结果发布。
  let normalizedPendingGraph: GraphBundle | undefined;
  const pendingGraphForCurrentPass = (): Readonly<GraphBundle> => {
    if (pendingSource) return pendingSource;
    normalizedPendingGraph ??= normalizePendingSolveGraph(sourceNodes, sourceEdges);
    return normalizedPendingGraph;
  };
  const incompleteResult = (result: ReturnType<typeof solveIntMinMax>): SolveGraphResult | undefined => {
    const search = result.integerSearch;
    if (!search || search.complete) return undefined;
    const pendingGraph = pendingGraphForCurrentPass();
    return {
      nodes: pendingGraph.nodes,
      edges: pendingGraph.edges,
      ...pendingSolveDerivedState(pendingGraph.nodes),
      solveIncomplete: {
        reason: 'integer-node-budget',
        exploredNodes: search.exploredNodes,
        nodeBudget: search.nodeBudget,
      },
    };
  };
  const thermalFeedbackBlockedResult = (
    heatNodeIds: readonly string[],
    message: string,
  ): SolveGraphResult => {
    const pendingGraph = pendingGraphForCurrentPass();
    const uniqueNodeIds = [...new Set(heatNodeIds)];
    const diagnostic: AppDiagnostic = {
      id: `thermal.feedback:${uniqueNodeIds.slice().sort().join(':')}`,
      code: 'thermal.equation-conflict',
      source: 'thermal',
      severity: 'error',
      blocking: true,
      subjects: uniqueNodeIds.map((nodeId) => ({ nodeId, role: 'affected' as const })),
      evidence: [{
        kind: 'thermal-equation',
        heatNodeIds: uniqueNodeIds,
        variableKeys: [],
        reason: 'heat-balance',
        variableNames: [],
      }],
      remedies: [],
    };
    return {
      nodes: pendingGraph.nodes,
      edges: pendingGraph.edges,
      ...pendingSolveDerivedState(pendingGraph.nodes),
      solveTrace: { status: 'conflict', processes: {}, edges: {} },
      conflict: { nodeIds: uniqueNodeIds, messages: [message] },
      diagnostics: [diagnostic],
    };
  };
  ({ nodes, edges } = flattenFoldSubgraphs(nodes, edges));
  edges = markRetiredBiologicalHeatEdges(nodes, edges).filter((edge) => !isRetiredBiologicalHeatEdge(edge));
  ({ nodes, edges } = syncLockedTemperatureChanges(nodes, edges, inverseSolutions));
  ({ nodes, edges } = syncLockedTransitions(nodes, edges));
  ({ nodes, edges } = syncSharedMaterialTemperatures(nodes, edges));
  ({ nodes, edges } = pruneIgnoredProcessPorts(nodes, edges));
  const settlementContext = materialSettlementContext(nodes, edges);
  const procNodes = nodes.filter((n) => n.data.kind === 'process');
  const procIds = new Set(procNodes.map((n) => n.id));
  // 多食物小动物=合并节点(每食物一条配方,求解器按供给分配只数)：逐边流量走线性解 linEdge、不显占比。
  const multiFoodCritterIds = new Set(
    procNodes.filter((n) => {
      const pd = n.data as ProcessNodeData;
      return !!pd.critter && processById.get(pd.processId)?.kind === 'critter' && critterFoodIds(pd.critter).length > 1;
    }).map((n) => n.id),
  );
  const multiFoodDuplicantIds = new Set(
    procNodes.filter((n) => {
      const pd = n.data as ProcessNodeData;
      return processById.get(pd.processId)?.id === 'd:standard' && duplicantFoodIdsOf(pd).length > 1;
    }).map((n) => n.id),
  );
  // 多灌溉植物=合并节点(每液体一条配方,求解器按供给分配株数)：同小动物多食物处理。
  const multiIrrigationPlantIds = new Set(
    procNodes.filter((n) => {
      const pd = n.data as ProcessNodeData;
      const proc = processById.get(pd.processId);
      return !!pd.plant && proc?.kind === 'plant' && plantIrrigationEls(pd.plant, proc.entityId).length > 1;
    }).map((n) => n.id),
  );
  const multiFoodSapTreeIds = new Set(
    procNodes.filter((n) => {
      const pd = n.data as ProcessNodeData;
      const proc = processById.get(pd.processId);
      return proc?.entityId === SAP_TREE_ID && sapTreePorts(pd.sapTree ?? DEFAULT_SAP_TREE_CONFIG).meta.foodPorts.length > 1;
    }).map((n) => n.id),
  );
  const heatSolvedTemperatureIds = new Set(
    procNodes.filter((n) => {
      const pd = n.data as ProcessNodeData;
      return temperatureChangeProcessDirection(pd.processId) === 'legacy'
        && (() => {
          const cfg = normalizeTemperatureChangeNodeConfig(pd.temperatureChange);
          return cfg.fromCMode === 'fromHeat' || cfg.toCMode === 'fromHeat';
        })();
    }).map((n) => n.id),
  );
  // 合并节点(含 extraRecipeIds / 多食物小动物 / 多灌溉植物 / 多食物52B):多配方共一个节点,逐边流量靠线性解(非占比)
  const mergedProcIds = new Set([
    ...procNodes.filter((n) => ((n.data as ProcessNodeData).recipeIds?.length ?? 0) > 1).map((n) => n.id),
    ...multiFoodCritterIds,
    ...multiFoodDuplicantIds,
    ...multiIrrigationPlantIds,
    ...multiFoodSapTreeIds,
    ...heatSolvedTemperatureIds,
  ]);
  const matIds = new Set(nodes.filter((n) => n.data.kind === 'material').map((n) => n.id));

  // 物质节点的对外开口 externalPort → 外部供需(pin)。balance / 开口端的净额由物质节点回填净流量(netByMat)显示,无独立节点。
  const extSupply = new Map<string, number>(); // matNodeId → 外部输入合计(pin 负值的 |.|)
  const extDemand = new Map<string, number>(); // matNodeId → 外部输出合计(pin 正值)
  for (const n of nodes) {
    if (n.data.kind !== 'material') continue;
    const ep = (n.data as MaterialNodeData).externalPort;
    if (!ep || ep.mode !== 'pin') continue;
    if (ep.value < 0) extSupply.set(n.id, (extSupply.get(n.id) ?? 0) + -ep.value); // 输入(负)
    else if (ep.value > 0) extDemand.set(n.id, (extDemand.get(n.id) ?? 0) + ep.value);  // 输出(正)
  }

  const inputsOf = new Map<string, Edge[]>();    // procId → 输入边(mat→proc)
  const outputsOf = new Map<string, Edge[]>();   // procId → 输出边(proc→mat)
  const producersOf = new Map<string, Edge[]>(); // matId → 生产边(proc→mat)
  const consumersOf = new Map<string, Edge[]>(); // matId → 消耗边(mat→proc)
  const push = (m: Map<string, Edge[]>, k: string, e: Edge) => { (m.get(k) ?? m.set(k, []).get(k)!).push(e); };
  for (const e of edges) {
    if ((e.data as { pending?: boolean })?.pending) continue; // 待配(pending)连接边:无速率、不算产/耗(节点爆红待配方覆盖)
    if ((e.data as { thermalPending?: boolean })?.thermalPending) continue; // 热账待求边:保留视觉关系,数值交给热量方程求解
    if (procIds.has(e.target)) { push(inputsOf, e.target, e); push(consumersOf, e.source, e); }
    if (procIds.has(e.source)) { push(outputsOf, e.source, e); push(producersOf, e.target, e); }
  }
  const rateOf = (e: Edge) => (e.data as { rate?: number; continuous?: boolean }) || {};

  // 只有带用户意图的连通分量才把自由变量的最小化结果回填到画布。
  // 没有锚点的裸配方（例如只摆一株植物、没有需求/固定供给）会被 LP 最小化成 0，
  // 但那不是“求出来 0”，只是还没开始算，所以节点仍应显示“待求”。
  const solveAdj = new Map<string, Set<string>>();
  const graphNodeIds = new Set(nodes.map((n) => n.id));
  const linkSolveNodes = (a: string, b: string) => {
    if (!graphNodeIds.has(a) || !graphNodeIds.has(b)) return;
    (solveAdj.get(a) ?? solveAdj.set(a, new Set()).get(a)!).add(b);
    (solveAdj.get(b) ?? solveAdj.set(b, new Set()).get(b)!).add(a);
  };
  for (const n of nodes) solveAdj.set(n.id, solveAdj.get(n.id) ?? new Set());
  for (const e of edges) {
    const ed = e.data as { pending?: boolean; fold?: boolean } | undefined;
    if (ed?.pending || ed?.fold || isDriverEdgeIgnored(e)) continue;
    linkSolveNodes(e.source, e.target);
  }
  const linkedDriverEdges = new Set<string>();
  for (const edge of edges) {
    if (!driverOf(edge) || linkedDriverEdges.has(edge.id)) continue;
    const group = driverEdgeGroup(edges, edge.id);
    group.forEach((item) => linkedDriverEdges.add(item.id));
    const active = [
      ...(!group.some((item) => driverOf(item)?.ignoredInput) ? [edge.source] : []),
      ...group.filter((item) => !driverOf(item)?.ignoredOutput).map((item) => item.target),
    ];
    for (const nodeId of active.slice(1)) linkSolveNodes(active[0], nodeId);
  }
  // Transport connects authored components, but does not supply an anchor itself.
  // A pinned producer/consumer on either side must reach all endpoints of its pool.
  const firstTransportNode = new Map<string, string>();
  for (const node of nodes) {
    if (node.data.kind !== 'material' || !normalizeTransportData(node.data).transport?.role) continue;
    const key = transportPoolKeyOf(node.data);
    if (key == null) continue;
    const first = firstTransportNode.get(key);
    if (first) linkSolveNodes(first, node.id);
    else firstTransportNode.set(key, node.id);
  }
  const solveComponentOf = new Map<string, string>();
  for (const n of nodes) {
    if (solveComponentOf.has(n.id)) continue;
    const root = n.id;
    const queue = [n.id];
    solveComponentOf.set(n.id, root);
    for (let i = 0; i < queue.length; i++) {
      const cur = queue[i];
      for (const next of solveAdj.get(cur) ?? []) {
        if (solveComponentOf.has(next)) continue;
        solveComponentOf.set(next, root);
        queue.push(next);
      }
    }
  }
  const anchoredComponents = new Set<string>();
  const markAnchored = (id: string) => {
    const comp = solveComponentOf.get(id);
    if (comp) anchoredComponents.add(comp);
  };
  for (const n of nodes) {
    if (n.data.kind === 'process') {
      const pd = n.data as ProcessNodeData;
      if (pd.pinned && pd.count != null && pd.count > 0) markAnchored(n.id);
    } else if (n.data.kind === 'material') {
      const md = n.data as MaterialNodeData;
      const ep = md.externalPort;
      if (ep?.mode === 'pin' || settlementContext.settlement(n.id, md) === 'breakpoint') markAnchored(n.id);
      if (md.temperature?.mode === 'variable' || (md.temperature?.mode === 'solve' && (md.temperature.editedAt ?? 0) > 0)) markAnchored(n.id);
    }
  }
  const isAnchoredNode = (id: string) => anchoredComponents.has(solveComponentOf.get(id) ?? '');

  // ── 线性求解(替代旧启发式松弛)──────────────────────────────────────────
  // 画布 → 线性系统:每过程=一个配方驱动(规模=台数变量)、每物质=物料平衡。
  // 开口物质(缺产或缺耗)自动挂自由 slack 吸收盈亏(盈亏前移到开口处);中间物质硬平衡
  //   → 下游需求/上游供给逼定中间规模(确定量),欠定的规模留空(诚实,不再猜)。
  // 已知差异(线性核故意不做,见记忆 oni-solver-redesign):动物/复制人不取整(给连续解,节点「建⌈n⌉·利用%」呈现)。
  // 照料、叮咬和设施使用均以普通虚拟资源端口进入同一套线性物料平衡；
  // 设施使用由人物输出事件、设施输入事件。
  const { graph, topologyIssues, ignoredPortRates, ignoredDriverPortRates } = storeToLinear(nodes, edges, {
    autoSlackOpenEnds: true,
    fixedMaterialDemands: thermalFeedback?.demands,
    fixedMaterialSupplies: thermalFeedback?.supplies,
  });
  if (topologyIssues.length > 0) {
    return topologyBlockedSolveResult(topologyIssues, topologyPendingGraph());
  }
  // 平衡断点从建模起允许结算缺口；外补最小化严格先于继承供给的利用目标。
  // 只有真实需求会产生必要缺口，不再根据双锚点或锁环决定补入资格。
  // 运输池、普通材料和显式供给上限仍使用各自的硬边界。
  const canvasConditionalInputMaterials = new Set(graph.boundaries
    .filter((boundary) => boundary.minimizeImport)
    .map((boundary) => boundary.material));
  const allConditionalInputMaterials = new Set(canvasConditionalInputMaterials);
  // 拆分分量不能把一次 solveGraph 的整数节点上限复制 N 份。
  // 所有分量共享同一账本；任一分量未完成时仍整图待求。
  const integerSolveBudget = {
    nodeBudget: Math.max(0, Math.floor(options.maxIntegerSearchNodes ?? 512)),
    remaining: Math.max(0, Math.floor(options.maxIntegerSearchNodes ?? 512)),
  };
  // 保留增量统计字段的兼容结构；统一求解不再执行外补资格反事实，成本为零。
  const fallbackProbeBudget = {
    nodeBudget: Math.max(0, Math.floor(options.maxIntegerSearchNodes ?? 512)),
    remaining: Math.max(0, Math.floor(options.maxIntegerSearchNodes ?? 512)),
  };
  type ProjectedComponentSolve =
    | { incomplete: SolveGraphResult }
    | {
        activeGraph: Graph;
        result: SolveResult;
        fallbackAmbiguousDrivers: Set<string>;
        fallbackAmbiguousBoundaries: Set<string>;
        zeroCycleDiagnostics?: AppDiagnostic[];
        zeroCycleContextKey?: string;
        zeroCycleProbeCost?: number;
      };
  const solveProjectedComponent = (graph: Graph): ProjectedComponentSolve => {
  // 每个分量只执行统一的断点整数求解，实际搜索成本计入全图共享预算。
  const componentNodeBudget = integerSolveBudget.remaining;
  let componentExploredNodes = 0;
  const graphMaterials = new Set([
    ...graph.boundaries.map((boundary) => boundary.material),
    ...graph.drivers.flatMap((driver) => driver.recipes.flatMap((recipe) => Object.keys(recipe.rates))),
  ]);
  const strictClosedMaterials = new Set(graph.strictClosedMaterials ?? []);
  const conditionalInputMaterials = new Set([...allConditionalInputMaterials]
    .filter((material) => graphMaterials.has(material) && !strictClosedMaterials.has(material)));
  const graphDriverById = new Map(graph.drivers.map((driver) => [driver.id, driver] as const));
  // 这里只分析外补解的发布歧义，不授予或收回任何补入资格。
  const findBreakpointImportComponents = () => {
    const undirected = new Map<string, Set<string>>();
    const directed = new Map<string, Set<string>>();
    const hardAnchors = new Set<string>();
    const materialKey = (material: string) => `material\u0000${material}`;
    const driverKey = (driver: string) => `driver\u0000${driver}`;
    const addDirected = (from: string, to: string) => {
      (directed.get(from) ?? directed.set(from, new Set()).get(from)!).add(to);
      if (!directed.has(to)) directed.set(to, new Set());
      (undirected.get(from) ?? undirected.set(from, new Set()).get(from)!).add(to);
      (undirected.get(to) ?? undirected.set(to, new Set()).get(to)!).add(from);
    };
    for (const driver of graph.drivers) {
      const key = driverKey(driver.id);
      if (driver.fixedCount != null && driver.fixedCountOrigin !== 'solver') hardAnchors.add(key);
      for (const recipe of driver.recipes) for (const [material, rate] of Object.entries(recipe.rates)) {
        if (Math.abs(rate) <= EPS) continue;
        if (rate < 0) addDirected(materialKey(material), key);
        else addDirected(key, materialKey(material));
      }
    }
    for (const boundary of graph.boundaries) {
      if (boundary.fixedValue != null || boundary.maxImport != null || boundary.minExport != null) {
        hardAnchors.add(materialKey(boundary.material));
      }
    }
    const componentOf = new Map<string, string>();
    const componentMembers = new Map<string, Set<string>>();
    const integerChoiceComponents = new Set<string>();
    const inputCapableMaterials = new Set<string>();
    const knownComponent = new Map<string, string>();
    for (const material of conditionalInputMaterials) {
      const start = materialKey(material);
      let component = knownComponent.get(start);
      if (component == null) {
        const members = new Set([start]), queue = [start];
        for (let index = 0; index < queue.length; index++) for (const next of undirected.get(queue[index]) ?? []) {
          if (!members.has(next)) { members.add(next); queue.push(next); }
        }
        component = [...members].sort()[0];
        componentMembers.set(component, members);
        for (const member of members) {
          knownComponent.set(member, component);
          if (member.startsWith('driver\u0000')) {
            const driver = graphDriverById.get(member.slice('driver\u0000'.length));
            if (driver?.discrete && driver.fixedCount == null) integerChoiceComponents.add(component);
          }
        }
      }
      componentOf.set(material, component);
      const seen = new Set([start]), queue = [start];
      for (let index = 0; index < queue.length && !inputCapableMaterials.has(material); index++) {
        for (const next of directed.get(queue[index]) ?? []) {
          if (hardAnchors.has(next)) { inputCapableMaterials.add(material); break; }
          if (!seen.has(next)) { seen.add(next); queue.push(next); }
        }
      }
    }
    return { componentOf, componentMembers, integerChoiceComponents, inputCapableMaterials };
  };
  let fallbackAmbiguousDrivers = new Set<string>();
  let fallbackAmbiguousBoundaries = new Set<string>();
  const activeGraph = graph;
  const solveLinear = (target: typeof graph) => {
    const result = solveIntMinMax(target, {
      maxSearchNodes: componentNodeBudget,
      // 精确证书属于开发期求解器检查；线上画布按数值求解结果发布，避免用户
      // 无法修复的机器尾差把整个连通分量降为“待求”。
      exactVerification: options.exactVerification === true,
    });
    const search = result.integerSearch;
    if (!search) return result;
    componentExploredNodes = Math.max(componentExploredNodes, search.exploredNodes);
    if (search.complete) return result;
    return {
      ...result,
      integerSearch: {
        ...search,
        exploredNodes: (integerSolveBudget.nodeBudget - integerSolveBudget.remaining) + search.exploredNodes,
        nodeBudget: integerSolveBudget.nodeBudget,
      },
    };
  };
  let lin = solveLinear(activeGraph);
  const pending = incompleteResult(lin);
  if (pending) return { incomplete: pending };
  // 缺口从同一套剪开模型中求得，不再根据硬锚点数量或冲突后的拓扑资格重解。
  // 连续模型认证完整最优面；若同一整数分量有多个可能外补口，仍保留原有的
  // 保守待求标记，不能把某个代表整数方案冒充所有等价方案。
  const directlyPossible = new Set(lin.externals
    .filter((external) => conditionalInputMaterials.has(external.material)
      && (external.range?.max ?? (external.determined ? external.value : Infinity)) > EPS)
    .map((external) => external.material));
  if (lin.status !== 'conflict' && directlyPossible.size > 0) {
    const topology = findBreakpointImportComponents();
    const activeComponents = new Set([...directlyPossible]
      .map((material) => topology.componentOf.get(material))
      .filter((component): component is string => component != null));
    const possibleInputMaterials = new Set([...conditionalInputMaterials].filter((material) => {
      const component = topology.componentOf.get(material);
      return component != null && activeComponents.has(component)
        && (directlyPossible.has(material)
          || (topology.integerChoiceComponents.has(component) && topology.inputCapableMaterials.has(material)));
    }));
    const provenZeroImports = certifyZeroBreakpointImports(graph, lin,
      [...possibleInputMaterials].filter(material => !directlyPossible.has(material)));
    for (const material of provenZeroImports) possibleInputMaterials.delete(material);
    const ambiguousComponents = new Set([...activeComponents].filter((component) => {
      const candidates = [...possibleInputMaterials]
        .filter((material) => topology.componentOf.get(material) === component);
      return topology.integerChoiceComponents.has(component) && candidates.length > 1
        && candidates.some((material) => !directlyPossible.has(material));
    }));
    const fallback = topology;
    const ambiguousDrivers = new Set<string>();
    const ambiguousBoundaries = new Set<string>();
    for (const component of ambiguousComponents) {
      for (const member of fallback.componentMembers.get(component) ?? []) {
        if (!member.startsWith('driver\u0000')) continue;
        const driverId = member.slice('driver\u0000'.length);
        // 用户硬钉的过程总规模在任何候选中都不会变，不能因为同
        // 分量存在断点选择就把它伪标为欠定。未钉死的路由驱动则保守标记。
        if (graphDriverById.get(driverId)?.fixedCount == null) {
          ambiguousDrivers.add(driverId);
        }
      }
      for (const material of possibleInputMaterials) {
        if (fallback.componentOf.get(material) === component) ambiguousBoundaries.add(material);
      }
    }
    fallbackAmbiguousDrivers = ambiguousDrivers;
    fallbackAmbiguousBoundaries = ambiguousBoundaries;
    lin = ambiguousComponents.size === 0 ? lin : {
      ...lin,
      status: 'underdetermined',
      scales: lin.scales.map((scale) => fallbackAmbiguousDrivers.has(scale.driver)
        ? { ...scale, determined: false, range: undefined,
            indeterminateReason: mergeIndeterminateReasons([scale.indeterminateReason, 'multiple-solutions']) }
        : scale),
      edges: lin.edges.map((edge) => (
        fallbackAmbiguousDrivers.has(edge.driver)
          ? {
              ...edge,
              determined: false,
              range: undefined,
              indeterminateReason: mergeIndeterminateReasons([edge.indeterminateReason, 'multiple-solutions']),
              // 两侧证书只属于代表整数方案，不能越过并列方案的待求状态。
              ...(edge.materialFlow ? {
                materialFlow: {
                  input: { value: edge.materialFlow.input.value, determined: false,
                    indeterminateReason: mergeIndeterminateReasons([edge.materialFlow.input.indeterminateReason, 'multiple-solutions']) },
                  output: { value: edge.materialFlow.output.value, determined: false,
                    indeterminateReason: mergeIndeterminateReasons([edge.materialFlow.output.indeterminateReason, 'multiple-solutions']) },
                },
              } : {}),
            }
          : edge
      )),
      externals: lin.externals.map((external) => fallbackAmbiguousBoundaries.has(external.material)
        ? { ...external, determined: false, range: undefined,
            indeterminateReason: mergeIndeterminateReasons([external.indeterminateReason, 'multiple-solutions']) }
        : external),
    };
  }
  integerSolveBudget.remaining = Math.max(0, integerSolveBudget.remaining - componentExploredNodes);
  return { activeGraph, result: lin, fallbackAmbiguousDrivers, fallbackAmbiguousBoundaries };
  };

  // 物料目标严格按纯 Linear Graph incidence 分开求解。Heat 侧车另建发布依赖组：
  // 两个线性分量可以各自优化，但若共享 Heat 的任一分量失败，同组结果全部暂不发布，
  // 防止把失败侧缺失的热贡献当成 0 后伪造温度。
  const componentNodeById = new Map(nodes.map((node) => [node.id, node] as const));
  const thermalIncidences = edges.flatMap((edge) => {
    if ((edge.data as { pending?: boolean; fold?: boolean } | undefined)?.pending) return [];
    const processId = procIds.has(edge.source) ? edge.source : procIds.has(edge.target) ? edge.target : undefined;
    const materialNodeId = processId === edge.source ? edge.target : processId === edge.target ? edge.source : undefined;
    const materialNode = materialNodeId ? componentNodeById.get(materialNodeId) : undefined;
    return processId && materialNode?.data.kind === 'material'
      && (materialNode.data as MaterialNodeData).materialId === 'Heat'
      ? [{ driverId: processId, material: materialNodeId! }]
      : [];
  });
  const thermalSidecarMaterials = new Set(thermalIncidences.map((incidence) => incidence.material));
  const thermalSidecarDrivers = new Set(thermalIncidences.map((incidence) => incidence.driverId));
  const projectedDriverIds = new Set(graph.drivers.map((driver) => driver.id));
  const ownerPublicationIncidences = [...procIds].flatMap((processId) => {
    const maintenanceDriverId = generatorTuneMaintenanceDriverId(processId);
    return projectedDriverIds.has(processId) && projectedDriverIds.has(maintenanceDriverId)
      ? [{ driverId: processId, peerDriverId: maintenanceDriverId } as const]
      : [];
  });
  type CompletedProjectedComponentSolve = Exclude<ProjectedComponentSolve, { incomplete: SolveGraphResult }>;
  type CachedProjectedComponentSolve = {
    outcome: CompletedProjectedComponentSolve;
    integerBudgetCost: number;
    fallbackBudgetCost: number;
  };
  const componentCache = runtime?.componentCache as LinearComponentSolveCache<CachedProjectedComponentSolve> | undefined;
  const componentSolutions: Array<ReturnType<typeof partitionLinearGraph>[number] & CompletedProjectedComponentSolve> = [];
  const zeroCycleProofBudget = { remaining: 3 };
  for (const component of partitionLinearGraph(graph)) {
    // thermalPending Heat 不进入普通 LP；它的固定热量由后面的热方程消费。
    // 若把这种“只有 Heat 边界”的投影视作独立线性冲突，会反过来阻断本应
    // 负责求温度/报告流量待求的热学侧车。没有热学关系的孤立 Heat 仍照常求解报错。
    const thermalSidecarOnly = component.driverIds.length === 0
      && component.materials.length > 0
      && component.materials.every((material) => thermalSidecarMaterials.has(material));
    if (thermalSidecarOnly) continue;

    // key 只覆盖投影后的求解输入；节点坐标、选择态等 UI 修改不会使它失效。
    // 断点的补入目标和供给规划条件属于投影输入，必须进入缓存 key。
    const graphMaterials = new Set([
      ...component.graph.boundaries.map((boundary) => boundary.material),
      ...component.graph.drivers.flatMap((driver) => (
        driver.recipes.flatMap((recipe) => Object.keys(recipe.rates))
      )),
    ]);
    const cacheKey = componentCache ? linearComponentSolveCacheKey(component.graph, {
      conditionalInputMaterials: [...allConditionalInputMaterials]
        .filter((material) => graphMaterials.has(material)),
      canvasConditionalInputMaterials: [...canvasConditionalInputMaterials]
        .filter((material) => graphMaterials.has(material)),
      exactVerification: options.exactVerification === true,
    }) : undefined;
    const componentNodeBudget = integerSolveBudget.remaining;
    const cached = cacheKey ? componentCache?.get(cacheKey) : undefined;
    const canReplay = !!cached
      && cached.integerBudgetCost <= integerSolveBudget.remaining
      && cached.fallbackBudgetCost <= fallbackProbeBudget.remaining;
    let outcome: ProjectedComponentSolve;
    let integerBudgetCost = 0;
    let fallbackBudgetCost = 0;
    if (cached && canReplay) {
      integerBudgetCost = cached.integerBudgetCost;
      fallbackBudgetCost = cached.fallbackBudgetCost;
      integerSolveBudget.remaining -= integerBudgetCost;
      fallbackProbeBudget.remaining -= fallbackBudgetCost;
      // 完整整数结果本身不随“剩余上限”变化，但公开的 nodeBudget 元数据应与
      // 当前冷求解一致，避免缓存把首次计算时的额度泄漏到本轮诊断/结果比较。
      outcome = cached.outcome.result.integerSearch ? {
        ...cached.outcome,
        result: {
          ...cached.outcome.result,
          integerSearch: {
            ...cached.outcome.result.integerSearch,
            nodeBudget: componentNodeBudget,
          },
        },
      } : cached.outcome;
    } else {
      const integerBefore = integerSolveBudget.remaining;
      const fallbackBefore = fallbackProbeBudget.remaining;
      outcome = solveProjectedComponent(component.graph);
      integerBudgetCost = Math.max(0, integerBefore - integerSolveBudget.remaining);
      fallbackBudgetCost = Math.max(0, fallbackBefore - fallbackProbeBudget.remaining);
    }
    if (!('incomplete' in outcome)) {
      // Pending heat may change the domain later, even when absent from this
      // linear component. Include that context in the diagnostic cache.
      const hasThermalSidecar = component.materials.some(material => thermalSidecarMaterials.has(material))
        || component.driverIds.some(id => thermalSidecarDrivers.has(id));
      const diagnosticBudget = Math.min(16, options.maxIntegerSearchNodes ?? 16);
      const beforeProofs = zeroCycleProofBudget.remaining;
      const contextKey = `${hasThermalSidecar}:${diagnosticBudget}:${beforeProofs}`;
      if (outcome.zeroCycleContextKey !== contextKey) {
        const zeroCycleDiagnostics = hasThermalSidecar || beforeProofs === 0 ? [] : analyzeZeroCycles(outcome.activeGraph, outcome.result, {
          canvasMaterialIds: matIds, canvasProcessIds: procIds, integerBudget: diagnosticBudget,
          proofBudget: zeroCycleProofBudget,
        });
        outcome = { ...outcome, zeroCycleContextKey: contextKey, zeroCycleDiagnostics,
          zeroCycleProbeCost: beforeProofs - zeroCycleProofBudget.remaining };
      } else zeroCycleProofBudget.remaining -= outcome.zeroCycleProbeCost ?? 0;
      if (outcome.result.verification?.complete !== false && cacheKey) {
        componentCache?.set(cacheKey, { outcome, integerBudgetCost, fallbackBudgetCost });
      }
    }
    componentEvents.push({
      inversePass,
      componentKey: component.key,
      driverIds: [...component.driverIds].sort(),
      materialIds: [...component.materials].sort(),
      cache: canReplay ? 'hit' : 'miss',
      solvedDriverCount: canReplay ? 0 : component.driverIds.length,
      reusedDriverCount: canReplay ? component.driverIds.length : 0,
      integerBudgetCost,
      fallbackBudgetCost,
    });
    if ('incomplete' in outcome) return outcome.incomplete;
    componentSolutions.push({ ...component, ...outcome });
  }

  const publicationComponents = partitionLinearGraph(graph, [
    ...thermalIncidences,
    ...ownerPublicationIncidences,
  ]);
  const publicationKeyByDriver = new Map(publicationComponents.flatMap((component) => (
    component.driverIds.map((driverId) => [driverId, component.key] as const)
  )));
  const publicationKeyByMaterial = new Map(publicationComponents.flatMap((component) => (
    component.materials.map((material) => [material, component.key] as const)
  )));
  const publicationKeyOf = (component: (typeof componentSolutions)[number]) => (
    component.driverIds.map((driverId) => publicationKeyByDriver.get(driverId)).find(Boolean)
      ?? component.materials.map((material) => publicationKeyByMaterial.get(material)).find(Boolean)
      ?? component.key
  );
  const conflictComponents = componentSolutions.filter((component) => component.result.status === 'conflict');
  const failedPublicationKeys = new Set(conflictComponents.map(publicationKeyOf));
  const solvedComponents = componentSolutions.filter((component) => (
    component.result.status !== 'conflict' && !failedPublicationKeys.has(publicationKeyOf(component))
  ));
  const withheldComponents = componentSolutions.filter((component) => !solvedComponents.includes(component));
  const failedLinearDriverIds = new Set(withheldComponents.flatMap((component) => component.driverIds));
  const failedLinearMaterialIds = new Set(withheldComponents.flatMap((component) => component.materials));
  const fallbackAmbiguousDrivers = new Set(solvedComponents
    .flatMap((component) => [...component.fallbackAmbiguousDrivers]));
  const fallbackAmbiguousBoundaries = new Set(solvedComponents
    .flatMap((component) => [...component.fallbackAmbiguousBoundaries]));
  const mergeSolvedComponents = (): SolveResult => {
    if (solvedComponents.length === 0) return conflictComponents[0]?.result ?? {
      status: 'determined', edges: [], scales: [], externals: [],
    };
    const exploredIntegerNodes = integerSolveBudget.nodeBudget - integerSolveBudget.remaining;
    return {
      status: conflictComponents.length === 0
        && solvedComponents.length === componentSolutions.length
        && solvedComponents.every((component) => component.result.status === 'determined')
        ? 'determined'
        : 'underdetermined',
      edges: solvedComponents.flatMap((component) => component.result.edges),
      scales: solvedComponents.flatMap((component) => component.result.scales),
      externals: solvedComponents.flatMap((component) => component.result.externals),
      materialSurplusIssues: componentSolutions.flatMap((component) => component.result.materialSurplusIssues ?? []),
      materialSurplusBalances: solvedComponents.flatMap((component) => component.result.materialSurplusBalances ?? []),
      ...(solvedComponents.some((component) => component.result.verification) ? {
        verification: {
          complete: solvedComponents.every((component) => component.result.verification?.complete !== false),
          issues: solvedComponents.flatMap((component) => component.result.verification?.issues ?? []),
        },
      } : {}),
      ...(exploredIntegerNodes > 0 ? {
        integerSearch: {
          complete: true,
          exploredNodes: exploredIntegerNodes,
          nodeBudget: integerSolveBudget.nodeBudget,
        },
      } : {}),
    };
  };
  const lin = mergeSolvedComponents();
  const unverifiedDriverIds = new Set(lin.scales
    .filter((scale) => scale.indeterminateReason === 'verification-incomplete')
    .map((scale) => scale.driver));
  const unverifiedMaterialIds = new Set([
    ...(lin.verification?.issues.flatMap((issue) => issue.materialIds) ?? []),
    ...lin.edges.filter((edge) => edge.indeterminateReason === 'verification-incomplete'
      || edge.materialFlow?.input.indeterminateReason === 'verification-incomplete'
      || edge.materialFlow?.output.indeterminateReason === 'verification-incomplete').map((edge) => edge.material),
    ...lin.externals.filter((external) => external.indeterminateReason === 'verification-incomplete').map((external) => external.material),
  ]);
  const conflictOptions = {
    canvasMaterialIds: matIds,
    canvasProcessIds: procIds,
    maxIntegerSearchNodes: options.maxIntegerSearchNodes,
    excludedMaterials: thermalSidecarMaterials,
  };
  const conflictProbeBudget = { remaining: 12 };
  const rocketNodesById = new Map(procNodes.filter((node) => (
    processById.get((node.data as ProcessNodeData).processId)?.kind === 'rocket'
  )).map((node) => [node.id, node]));
  let diagnostics: AppDiagnostic[] = conflictComponents.flatMap((component): AppDiagnostic[] => {
    // The zero-capacity constraint gates incomplete craft. Present the actual
    // configuration problem, never a suggestion to increase the number of ships.
    const incompleteRockets = component.activeGraph.drivers
      .filter((driver) => driver.capCount === 0 && rocketNodesById.has(driver.id));
    if (incompleteRockets.length > 0) return incompleteRockets.map((driver): AppDiagnostic => {
      const data = rocketNodesById.get(driver.id)!.data as ProcessNodeData;
      const ports = rocketPorts(data.rocket);
      const missingPorts = ports.inputs.some((port) => !edges.some((edge) => (
        edge.target === driver.id && materialIdOfNode(nodes, edge.source) === port.materialId
      ))) || ports.outputs.some((port) => !edges.some((edge) => (
        edge.source === driver.id && materialIdOfNode(nodes, edge.target) === port.materialId
      )));
      return {
        id: `provider.rocket-configuration:${driver.id}`,
        code: 'provider.rocket-configuration', source: 'provider', severity: 'error', blocking: true,
        subjects: [{ nodeId: driver.id, role: 'cause' }],
        evidence: [{ kind: 'rocket-configuration', processNodeId: driver.id,
          codes: ports.meta.diagnostics.filter((entry) => entry.severity === 'error').map((entry) => entry.code),
          missingPorts }],
        remedies: [],
      };
    });
    const diagnosticKey = runtime?.conflictDiagnosticCache ? linearComponentSolveCacheKey(component.activeGraph, {
      conditionalInputMaterials: component.materials.filter(material => thermalSidecarMaterials.has(material)),
      canvasConditionalInputMaterials: [],
      exactVerification: options.exactVerification === true,
    }) + JSON.stringify({
      conflict: component.result.conflict, integerBudget: options.maxIntegerSearchNodes ?? 512,
      proofBudget: conflictProbeBudget.remaining,
      materials: component.materials.filter(id => matIds.has(id)).sort(),
      processes: component.driverIds.filter(id => procIds.has(id)).sort(),
    }) : undefined;
    const cached = diagnosticKey ? runtime?.conflictDiagnosticCache?.get(diagnosticKey) : undefined;
    if (cached && cached.probeCost <= conflictProbeBudget.remaining) {
      conflictProbeBudget.remaining -= cached.probeCost;
      return cached.diagnostics;
    }
    const before = conflictProbeBudget.remaining;
    const diagnosed = analyzeSolverConflict(component.activeGraph, component.result, {
      ...conflictOptions, probeBudget: conflictProbeBudget,
    });
    if (diagnosticKey) runtime?.conflictDiagnosticCache?.set(diagnosticKey, {
      diagnostics: diagnosed, probeCost: before - conflictProbeBudget.remaining,
    });
    return diagnosed;
  });
  diagnostics.push(...solvedComponents.flatMap(component => component.zeroCycleDiagnostics ?? []));
  // 调校维护是合成 Driver，但用户只看得到所属发电机节点。把约束证据中的
  // maintenance driver 映射回 owner，确保部分成功模式下仍能高亮真实修复入口。
  const maintenanceOwnerByDriver = new Map([...procIds].map((processId) => [
    generatorTuneMaintenanceDriverId(processId),
    processId,
  ] as const));
  diagnostics = diagnostics.map((diagnostic) => {
    const ownerIds = new Set(diagnostic.evidence.flatMap((evidence) => (
      evidence.kind === 'constraints'
        ? evidence.constraints.flatMap((constraint) => (
            'driverId' in constraint && maintenanceOwnerByDriver.has(constraint.driverId)
              ? [maintenanceOwnerByDriver.get(constraint.driverId)!]
              : []
          ))
        : []
    )));
    if (ownerIds.size === 0) return diagnostic;
    const existing = new Set(diagnostic.subjects.map((subject) => subject.nodeId));
    return {
      ...diagnostic,
      subjects: [
        ...diagnostic.subjects,
        ...[...ownerIds]
          .filter((nodeId) => !existing.has(nodeId))
          .map((nodeId) => ({ nodeId, role: 'cause' as const })),
      ],
    };
  });
  // 两个独立坏分量可能生成同名通用诊断；保留首个兼容 ID，后续稳定加序号。
  const diagnosticIdUses = new Map<string, number>();
  diagnostics = diagnostics.map((diagnostic) => {
    const used = diagnosticIdUses.get(diagnostic.id) ?? 0;
    diagnosticIdUses.set(diagnostic.id, used + 1);
    return used === 0 ? diagnostic : { ...diagnostic, id: `${diagnostic.id}:component-${used + 1}` };
  });
  for (const component of solvedComponents) {
    for (const boundary of component.activeGraph.boundaries) {
      if (unverifiedMaterialIds.has(boundary.material)) continue;
      if (!boundary.maximizeImport || boundary.maxImport == null || boundary.maxImport <= EPS || !matIds.has(boundary.material)) continue;
      const actual = Math.max(0, component.result.externals
        .find((external) => external.material === boundary.material)?.value ?? 0);
      const tolerance = Math.max(EPS, boundary.maxImport * 1e-6);
      if (actual >= boundary.maxImport - tolerance) continue;
      diagnostics.push({
        id: `solver.input-underutilized:${boundary.material}`,
        code: 'solver.input-underutilized',
        source: 'solver',
        // 固定输入表达“最多可用量”，未用满是正常的闲置容量，不应占用画布警告条。
        // 仍保留 info 证据，便于详情/调试解释目标量与实际使用量。
        severity: 'info',
        blocking: false,
        subjects: [{ nodeId: boundary.material, role: 'affected' }],
        evidence: [{
          kind: 'supply-utilization',
          materialNodeId: boundary.material,
          target: boundary.maxImport,
          actual,
        }],
        remedies: [],
      });
    }
  }
  // counts 放【单配方】驱动的规模；合并节点一驱动多条 scale，其总规模由 mergedTotal 汇总。
  //  新版 min/max:欠定的也放**ε-最小化的值**(=推荐最少台数),节点照常显数值,欠定由 `undetermined` 标琥珀 → 「最少 N,但解不唯一」。
  //  0 也是有效求解值,但只在有锚点的分量里回填；裸图空跑的 0 不写回,保持“待求”。
  const counts = new Map<string, number>();
  if (lin.status !== 'conflict') {
    for (const s of lin.scales) {
      if (unverifiedDriverIds.has(s.driver) || mergedProcIds.has(s.driver) || !Number.isFinite(s.value) || !isAnchoredNode(s.driver)) continue;
      counts.set(s.driver, Math.abs(s.value) < EPS ? 0 : s.value);
    }
  }
  // 普通多配方过程（如堆肥堆）的总等效规模同样是 Σrecipe scale。
  // 边已经按逐配方线性解显示总流量；节点也必须回填同一总规模，不能在解已确定时仍显示「待求」。
  const mergedTotal = new Map<string, number>();
  if (lin.status !== 'conflict') {
    for (const s of lin.scales) {
      if (unverifiedDriverIds.has(s.driver) || !mergedProcIds.has(s.driver) || !Number.isFinite(s.value) || !isAnchoredNode(s.driver)) continue;
      mergedTotal.set(s.driver, (mergedTotal.get(s.driver) ?? 0) + s.value);
    }
  }
  // 多食物小动物虽是合并节点(不入 counts),其**总台数**=Σ各食物配方 scale,仍要显示在节点上。
  const critterTotal = new Map<string, number>();
  if (lin.status !== 'conflict') for (const s of lin.scales) if (!unverifiedDriverIds.has(s.driver) && multiFoodCritterIds.has(s.driver) && isAnchoredNode(s.driver)) critterTotal.set(s.driver, (critterTotal.get(s.driver) ?? 0) + s.value);
  // 多灌溉植物总株数 = Σ各液体配方 scale(同多食物小动物)。
  const plantTotal = new Map<string, number>();
  if (lin.status !== 'conflict') for (const s of lin.scales) if (!unverifiedDriverIds.has(s.driver) && multiIrrigationPlantIds.has(s.driver) && isAnchoredNode(s.driver)) plantTotal.set(s.driver, (plantTotal.get(s.driver) ?? 0) + s.value);
  // 同一驱动/物质仍只有一条净流结果；断点另保留两侧流量，按实际画布边方向取值。
  const linEdge = new Map<string, EdgeResult>();
  for (const e of lin.edges) linEdge.set(`${e.driver}|${e.material}`, e);
  const linearResultForCanvasEdge = (
    processId: string,
    materialNodeId: string,
    edge?: Edge,
  ) => {
    const maintenance = !!(edge?.data as { generatorTuneMaintenance?: boolean } | undefined)?.generatorTuneMaintenance;
    if (maintenance) {
      const fixedMaintenance = linEdge.get(`${generatorTuneMaintenanceDriverId(processId)}|${materialNodeId}`);
      if (fixedMaintenance) return fixedMaintenance;
    }
    const aggregate = linEdge.get(`${processId}|${materialNodeId}`);
    if (aggregate?.materialFlow && edge) {
      if (edge.source === processId) return aggregate.materialFlow.output;
      if (edge.target === processId) return aggregate.materialFlow.input;
    }
    return aggregate;
  };
  const heatSolvedTemperatureConfig = new Map<string, Required<TemperatureChangeNodeConfig>>();
  const heatSolvedTemperatureFlow = new Map<string, number>();
  const heatSolvedMaterialTemperature = new Map<string, number>();
  const derivedInverseSolutions = new Map<string, InverseTemperatureSolution>();
  const inverseTemperatureSolveErrors = new Map<string, string>();
  if (lin.status !== 'conflict') {
    for (const procId of heatSolvedTemperatureIds) {
      if (failedLinearDriverIds.has(procId)) continue;
      const procNode = nodes.find((n) => n.id === procId);
      if (!procNode || procNode.data.kind !== 'process') continue;
      const cfg = normalizeTemperatureChangeNodeConfig((procNode.data as ProcessNodeData).temperatureChange);
      const materialIn = edges.find((e) => e.target === procId && materialIdOfNode(nodes, e.source) === cfg.materialId);
      const materialOut = edges.find((e) => e.source === procId && materialIdOfNode(nodes, e.target) === cfg.materialId);
      const materialResult = [
        materialOut ? linearResultForCanvasEdge(procId, materialOut.target, materialOut) : undefined,
        materialIn ? linearResultForCanvasEdge(procId, materialIn.source, materialIn) : undefined,
      ].find((result) => result?.determined && result.value > EPS);
      if (materialResult?.determined && materialResult.value > EPS) {
        heatSolvedTemperatureFlow.set(procId, materialResult.value);
      } else {
        inverseTemperatureSolveErrors.set(procId, '流量数据还待求，无法反推温度');
      }
      const inverseSolution = inverseSolutions.get(procId);
      if (inverseSolution) {
        heatSolvedTemperatureConfig.set(procId, inverseSolution.config);
        const solvesInput = inverseSolution.config.fromCMode === 'fromHeat';
        const solvedNodeIds = solvesInput
          ? materialIn ? [materialIn.source] : []
          : edges
              .filter((edge) => edge.source === procId && materialIdOfNode(nodes, edge.target) !== 'Heat')
              .map((edge) => edge.target);
        const solvedC = solvesInput ? inverseSolution.config.fromC : inverseSolution.config.toC;
        for (const nodeId of solvedNodeIds) heatSolvedMaterialTemperature.set(nodeId, solvedC);
      }
    }
  }

  type HeatEquation = { constant: number; coeffs: Map<string, number> };
  const heatEquations = new Map<string, HeatEquation>();
  const thermalTerms: Array<{
    edgeId: string;
    heatNodeId: string;
    coeffs: Map<string, number>;
    constant: number;
    /** 只有真实线性吞吐确定的项才能汇总成第二阶段固定 Heat 需求。 */
    demandEligible: boolean;
    /** 公式输入完整；false 的占位项必须继续显示待求，不能发布伪造的 0 热量。 */
    formulaComplete: boolean;
  }> = [];
  const expectedThermalEdgeIdsByHeatNode = new Map<string, Set<string>>();
  const solvedThermalTermValues = new Map<(typeof thermalTerms)[number], number>();
  const heatSolvedEdgeFlow = new Map<string, number>();
  const heatSolvedEdgeSignedFlow = new Map<string, number>();
  const anchoredHeatNodes = new Set<string>();
  const strictHeatEquationNodes = new Set<string>();
  const nodeById = new Map(nodes.map((n) => [n.id, n]));
  const expectThermalEdge = (heatEdge: Edge | undefined) => {
    if (!heatEdge) return;
    const heatNodeId = materialIdOfNode(nodes, heatEdge.source) === 'Heat'
      ? heatEdge.source
      : materialIdOfNode(nodes, heatEdge.target) === 'Heat'
        ? heatEdge.target
        : undefined;
    if (!heatNodeId) return;
    const edgeIds = expectedThermalEdgeIdsByHeatNode.get(heatNodeId) ?? new Set<string>();
    edgeIds.add(heatEdge.id);
    expectedThermalEdgeIdsByHeatNode.set(heatNodeId, edgeIds);
  };
  const temperatureUnknownKey = (materialNodeId: string): string => {
    const node = nodeById.get(materialNodeId);
    const temperature = node?.data.kind === 'material' ? (node.data as MaterialNodeData).temperature : undefined;
    return validTemperatureVariableRef(temperature)
      ? temperatureVariableEquationKey(temperature.variableName)
      : temperatureNodeEquationKey(materialNodeId);
  };
  const temperatureUnknownMembers = new Map<string, string[]>();
  for (const node of nodes) {
    if (node.data.kind !== 'material') continue;
    const key = temperatureUnknownKey(node.id);
    const members = temperatureUnknownMembers.get(key) ?? [];
    members.push(node.id);
    temperatureUnknownMembers.set(key, members);
  }
  const procOf = (id: string): Process | undefined => {
    const n = nodeById.get(id);
    return n?.data.kind === 'process' ? processById.get((n.data as ProcessNodeData).processId) : undefined;
  };
  const isTemperatureProcess = (proc: Process | undefined) => isTemperatureChangeProcessId(proc?.id) || proc?.kind === 'transition';
  const linearDriverById = new Map(graph.drivers.map((driver) => [driver.id, driver] as const));
  // “线性核给出的 0”有两种含义：真实物料边界/固定运行约束下的确定零流，
  // 或完全无锚图为了选代表点而得到的 0。只有前者能进入完整热量账本；
  // 后者仍需 thermalProcessScales 的比例 seed 来求温度关系。
  const materialFlowAnchoredComponents = new Set<string>();
  for (const node of nodes) {
    const componentId = solveComponentOf.get(node.id);
    if (!componentId) continue;
    if (node.data.kind === 'material') {
      if (settlementContext.externalPort(node.id, node.data as MaterialNodeData) != null) {
        materialFlowAnchoredComponents.add(componentId);
      }
      continue;
    }
    if (linearDriverById.get(node.id)?.fixedCount != null) {
      materialFlowAnchoredComponents.add(componentId);
    }
  }
  const hasMaterialFlowAnchor = (nodeId: string): boolean => (
    materialFlowAnchoredComponents.has(solveComponentOf.get(nodeId) ?? '')
  );
  const isDemandEligibleLinearFlow = (
    processNodeId: string,
    result: { value: number; determined: boolean } | undefined,
  ): boolean => !!result?.determined && (
    result.value > EPS || (result.value >= -EPS && hasMaterialFlowAnchor(processNodeId))
  );
  // Heat 单一端口、且没有 fixedCount 的普通过程，是“由热需求反求
  // 规模”的直接可调热源（例如按需求计算的液体加热器）。它首遍在线性核中的 0
  // 只是缺少消费者时的最小代表点，不能反过来成为温度方程的固定热量。
  const isDemandDrivenHeatSource = (procId: string, heatNodeId: string): boolean => {
    const driver = linearDriverById.get(procId);
    if (!driver || driver.fixedCount != null || driver.recipes.length === 0) return false;
    let producesHeat = false;
    for (const recipe of driver.recipes) {
      for (const [materialNodeId, rate] of Object.entries(recipe.rates)) {
        if (Math.abs(rate) <= EPS) continue;
        if (materialNodeId !== heatNodeId) return false;
        if (rate > EPS) producesHeat = true;
      }
    }
    return producesHeat;
  };
  const demandDrivenHeatNodeIds = new Set<string>();
  for (const edge of edges) {
    const sourceMat = materialIdOfNode(nodes, edge.source);
    const targetMat = materialIdOfNode(nodes, edge.target);
    if (sourceMat !== 'Heat' && targetMat !== 'Heat') continue;
    const procId = procIds.has(edge.source) ? edge.source : procIds.has(edge.target) ? edge.target : undefined;
    const heatNodeId = sourceMat === 'Heat' ? edge.source : edge.target;
    if (procId && isDemandDrivenHeatSource(procId, heatNodeId)) demandDrivenHeatNodeIds.add(heatNodeId);
  }
  // 热源可以经液温调节器等设备，把热量从一本 Heat 账搬到另一本。
  // 沿全部输入均有可调热源的纯 Heat 路径传播；下游需求回灌 LP 后，
  // 守恒方程会同时反求整条链的运行量。必须从真实热源出发，不能让
  // 无源搬热环自举，也不能把固定运行量或物料生产过程当成自由热源。
  const heatRelays = graph.drivers.flatMap((driver) => {
    if (driver.fixedCount != null) return [];
    const rates = driver.recipes.flatMap((recipe) => Object.entries(recipe.rates))
      .filter(([, rate]) => Math.abs(rate) > EPS);
    if (rates.some(([materialNodeId]) => materialIdOfNode(nodes, materialNodeId) !== 'Heat')) return [];
    const inputs = rates.filter(([, rate]) => rate < -EPS).map(([id]) => id);
    const outputs = rates.filter(([, rate]) => rate > EPS).map(([id]) => id);
    return inputs.length > 0 && outputs.length > 0 ? [{ inputs, outputs }] : [];
  });
  let heatReachabilityChanged = true;
  while (heatReachabilityChanged) {
    heatReachabilityChanged = false;
    for (const relay of heatRelays) {
      if (!relay.inputs.every((id) => demandDrivenHeatNodeIds.has(id))) continue;
      for (const id of relay.outputs) {
        if (demandDrivenHeatNodeIds.has(id)) continue;
        demandDrivenHeatNodeIds.add(id);
        heatReachabilityChanged = true;
      }
    }
  }
  // 与“热需求反推热源”对称：若线性核里已有真实且可调的 Heat 消费路径，
  // 则首遍由 thermalPending 边算出的确定放热可以作为固定供给回灌，反求
  // 该消费系统规模。固定规模的消费者不能靠反馈消除真正的闭合热账冲突。
  // 这里按投影后的负系数识别，避免把只存在于热学侧车的 pending 端口误算两次。
  const supplyDrivenHeatNodeIds = new Set<string>();
  for (const driver of graph.drivers) {
    if (driver.fixedCount != null) continue;
    for (const recipe of driver.recipes) {
      for (const [materialNodeId, rate] of Object.entries(recipe.rates)) {
        if (rate < -EPS && materialIdOfNode(nodes, materialNodeId) === 'Heat') {
          supplyDrivenHeatNodeIds.add(materialNodeId);
        }
      }
    }
  }
  const nonHeatMaterialEdge = (edge: Edge, procId: string): string | undefined => {
    const matNodeId = edge.source === procId ? edge.target : edge.target === procId ? edge.source : undefined;
    return matNodeId && materialIdOfNode(nodes, matNodeId) !== 'Heat' ? matNodeId : undefined;
  };
  const thermalProcessScales = (() => {
    const thermalProcIds = new Set(
      procNodes
        .filter((n) => n.data.kind === 'process'
          && !failedLinearDriverIds.has(n.id)
          && isTemperatureProcess(processById.get((n.data as ProcessNodeData).processId)))
        .map((n) => n.id),
    );
    const procToMats = new Map<string, Set<string>>();
    const matToProcs = new Map<string, Set<string>>();
    const addTouch = (procId: string, matNodeId: string) => {
      (procToMats.get(procId) ?? procToMats.set(procId, new Set()).get(procId)!).add(matNodeId);
      (matToProcs.get(matNodeId) ?? matToProcs.set(matNodeId, new Set()).get(matNodeId)!).add(procId);
    };
    for (const procId of thermalProcIds) {
      for (const edge of [...(inputsOf.get(procId) ?? []), ...(outputsOf.get(procId) ?? [])]) {
        const matNodeId = nonHeatMaterialEdge(edge, procId);
        if (matNodeId) addTouch(procId, matNodeId);
      }
    }
    const scales = new Map<string, number>();
    for (const procId of thermalProcIds) {
      const count = counts.get(procId);
      if (count != null && count > EPS) scales.set(procId, count);
    }
    const seen = new Set<string>();
    for (const start of thermalProcIds) {
      if (seen.has(start)) continue;
      const component = new Set<string>();
      const queue = [start];
      seen.add(start);
      for (let i = 0; i < queue.length; i++) {
        const procId = queue[i];
        component.add(procId);
        for (const matNodeId of procToMats.get(procId) ?? []) {
          for (const nextProcId of matToProcs.get(matNodeId) ?? []) {
            if (!seen.has(nextProcId)) {
              seen.add(nextProcId);
              queue.push(nextProcId);
            }
          }
        }
      }
      if ([...component].some((procId) => scales.has(procId))) continue;
      const sourceProc = [...component].find((procId) =>
        (inputsOf.get(procId) ?? []).some((edge) => {
          const matNodeId = nonHeatMaterialEdge(edge, procId);
          return !!matNodeId && !(producersOf.get(matNodeId) ?? []).some((prod) => component.has(prod.source));
        }),
      );
      const seed = sourceProc ?? component.values().next().value;
      if (seed) scales.set(seed, 1);
    }
    let changed = true;
    while (changed) {
      changed = false;
      for (const [matNodeId] of matToProcs) {
        const producers = (producersOf.get(matNodeId) ?? [])
          .filter((edge) => thermalProcIds.has(edge.source))
          .map((edge) => ({ procId: edge.source, rate: rateOf(edge).rate ?? 0 }));
        const consumers = (consumersOf.get(matNodeId) ?? [])
          .filter((edge) => thermalProcIds.has(edge.target))
          .map((edge) => ({ procId: edge.target, rate: rateOf(edge).rate ?? 0 }));
        if (producers.length !== 1 || consumers.length !== 1) continue;
        const [producer] = producers;
        const [consumer] = consumers;
        if (producer.rate <= EPS || consumer.rate <= EPS) continue;
        const producerScale = scales.get(producer.procId);
        const consumerScale = scales.get(consumer.procId);
        if (producerScale != null && consumerScale == null) {
          scales.set(consumer.procId, (producerScale * producer.rate) / consumer.rate);
          changed = true;
        } else if (consumerScale != null && producerScale == null) {
          scales.set(producer.procId, (consumerScale * consumer.rate) / producer.rate);
          changed = true;
        }
      }
    }
    return scales;
  })();
  const materialIgnoresHeat = (nodeId: string): boolean => {
    const n = nodeById.get(nodeId);
    return n?.data.kind === 'material' && (n.data as MaterialNodeData).temperature?.mode === 'ignore';
  };
  const materialExplicitlySolvesHeat = (nodeId: string | undefined): boolean => {
    if (!nodeId) return false;
    const n = nodeById.get(nodeId);
    const temp = n?.data.kind === 'material' ? (n.data as MaterialNodeData).temperature : undefined;
    return temp?.mode === 'variable' || (temp?.mode === 'solve' && (temp.editedAt ?? 0) > 0);
  };
  const knownMaterialTemperature = (nodeId: string, ignoreProcessId?: string): number | undefined => {
    if (materialIgnoresHeat(nodeId)) return undefined;
    const n = nodeById.get(nodeId);
    const temp = n?.data.kind === 'material' ? (n.data as MaterialNodeData).temperature : undefined;
    if ((temp?.mode === 'fixed' || temp?.mode === 'default') && Number.isFinite(temp.valueC)) return temp.valueC;
    return fixedMaterialTemperatureFromProducers(nodes, edges, nodeId, ignoreProcessId);
  };
  const edgeFlowValue = (edge: Edge, procId: string, matNodeId: string): number | undefined => {
    if (unverifiedDriverIds.has(procId) || unverifiedMaterialIds.has(matNodeId)) return undefined;
    const le = linearResultForCanvasEdge(procId, matNodeId, edge);
    if (mergedProcIds.has(procId)) {
      return le?.determined ? le.value : undefined;
    }
    if (linEdge.get(`${procId}|${matNodeId}`)?.materialFlow && !le?.determined) return undefined;
    const cnt = counts.get(procId);
    const rate = (edge.data as { rate?: number } | undefined)?.rate;
    return cnt != null && rate != null ? cnt * rate : undefined;
  };
  const edgeThermalFlowValue = (edge: Edge | undefined, procId: string, matNodeId: string | undefined): number | undefined => {
    if (!edge || !matNodeId) return undefined;
    // Unit-scale previews are useful for bare thermal chains, but cannot replace
    // an actual flow whose material solve explicitly failed verification.
    if (unverifiedDriverIds.has(procId) || unverifiedMaterialIds.has(matNodeId)) return undefined;
    const linear = linearResultForCanvasEdge(procId, matNodeId, edge);
    if (isDemandEligibleLinearFlow(procId, linear) && linear!.value <= EPS) return 0;
    const actual = edgeFlowValue(edge, procId, matNodeId);
    if (actual != null && actual > EPS) return actual;
    const rate = (edge.data as { rate?: number } | undefined)?.rate;
    const scale = thermalProcessScales.get(procId);
    if (rate != null && scale != null) return rate * scale;
    return rate != null ? rate : undefined;
  };
  const heatEdgeHasPinnedHeat = (edge: Edge | undefined): boolean => {
    if (!edge) return false;
    const heatNodeId = materialIdOfNode(nodes, edge.source) === 'Heat' ? edge.source
      : materialIdOfNode(nodes, edge.target) === 'Heat' ? edge.target
      : undefined;
    const heatNode = heatNodeId ? nodeById.get(heatNodeId) : undefined;
    return heatNode?.data.kind === 'material' && (heatNode.data as MaterialNodeData).externalPort?.mode === 'pin';
  };
  const equationForHeat = (heatNodeId: string): HeatEquation => {
    const eq = heatEquations.get(heatNodeId) ?? { constant: 0, coeffs: new Map<string, number>() };
    heatEquations.set(heatNodeId, eq);
    return eq;
  };
  const addCoeff = (eq: HeatEquation, key: string, value: number) => {
    if (Math.abs(value) <= EPS) return;
    const next = (eq.coeffs.get(key) ?? 0) + value;
    if (Math.abs(next) <= EPS) eq.coeffs.delete(key);
    else eq.coeffs.set(key, next);
  };
  const addTemperatureTerm = (
    eq: HeatEquation,
    materialNodeId: string | undefined,
    coefficient: number,
    fallbackC?: number,
    ignoreProcessId?: string,
    solveDefault = false,
  ): boolean => {
    if (!materialNodeId) {
      if (Number.isFinite(fallbackC)) {
        eq.constant += coefficient * fallbackC!;
        return true;
      }
      return false;
    }
    if (materialIgnoresHeat(materialNodeId)) return false;
    if (materialExplicitlySolvesHeat(materialNodeId)) {
      addCoeff(eq, temperatureUnknownKey(materialNodeId), coefficient);
      return true;
    }
    const n = nodeById.get(materialNodeId);
    const temp = n?.data.kind === 'material' ? (n.data as MaterialNodeData).temperature : undefined;
    if (solveDefault && temp?.mode === 'default') {
      addCoeff(eq, temperatureUnknownKey(materialNodeId), coefficient);
      return true;
    }
    const known = knownMaterialTemperature(materialNodeId, ignoreProcessId);
    if (known != null) {
      eq.constant += coefficient * known;
      return true;
    }
    if (Number.isFinite(fallbackC)) {
      eq.constant += coefficient * fallbackC!;
      return true;
    }
    addCoeff(eq, temperatureUnknownKey(materialNodeId), coefficient);
    return true;
  };
  const addThermalContribution = (
    heatEdge: Edge | undefined,
    flowGs: number | undefined,
    materialId: string | undefined,
    fromNodeId: string | undefined,
    toNodeId: string | undefined,
    fromFallbackC?: number,
    toFallbackC?: number,
    ignoreProcessId?: string,
    solveDefault = false,
    demandEligible = false,
  ) => {
    if (!heatEdge) return;
    const heatNodeId = materialIdOfNode(nodes, heatEdge.source) === 'Heat' ? heatEdge.source : heatEdge.target;
    const addIncompleteTerm = () => thermalTerms.push({
      edgeId: heatEdge.id,
      heatNodeId,
      coeffs: new Map(),
      constant: 0,
      demandEligible: false,
      formulaComplete: false,
    });
    if (flowGs == null || flowGs < -EPS || !materialId
      || materialIgnoresHeat(fromNodeId ?? '') || materialIgnoresHeat(toNodeId ?? '')) {
      addIncompleteTerm();
      return;
    }
    if (flowGs <= EPS) {
      thermalTerms.push({
        edgeId: heatEdge.id,
        heatNodeId,
        coeffs: new Map(),
        constant: 0,
        demandEligible,
        formulaComplete: true,
      });
      return;
    }
    const capacity = (flowGs / 1000) * specificHeatCapacityOf(materialId);
    if (!Number.isFinite(capacity) || capacity <= EPS) {
      addIncompleteTerm();
      return;
    }
    const term: HeatEquation = { constant: 0, coeffs: new Map<string, number>() };
    if (!addTemperatureTerm(term, fromNodeId, capacity, fromFallbackC, ignoreProcessId, solveDefault)
      || !addTemperatureTerm(term, toNodeId, -capacity, toFallbackC, ignoreProcessId, solveDefault)) {
      addIncompleteTerm();
      return;
    }
    const eq = equationForHeat(heatNodeId);
    eq.constant += term.constant;
    for (const [key, value] of term.coeffs) addCoeff(eq, key, value);
    // 某一端温度已知只代表这部分热焓可计算，不代表 Heat 端点必须净额为 0。
    // 外部加热相变常同时包含“已知产物温度”和“待求来料温度”；
    // 只有显式 Heat 固定值、非热学锚点或真正的内部一进一出闭账才会在后续激活方程。
    thermalTerms.push({
      edgeId: heatEdge.id,
      heatNodeId,
      coeffs: term.coeffs,
      constant: term.constant,
      demandEligible,
      formulaComplete: true,
    });
  };

  if (lin.status !== 'conflict') {
    for (const n of nodes) {
      if (failedLinearMaterialIds.has(n.id)) continue;
      if (n.data.kind === 'material' && (n.data as MaterialNodeData).materialId === 'Heat') {
        const ep = (n.data as MaterialNodeData).externalPort;
        if (ep?.mode === 'pin') {
          const eq = equationForHeat(n.id);
          anchoredHeatNodes.add(n.id);
          strictHeatEquationNodes.add(n.id);
          eq.constant += ep.value < 0 ? -ep.value : -ep.value;
        }
      }
    }

    for (const edge of edges) {
      const sourceMat = materialIdOfNode(nodes, edge.source);
      const targetMat = materialIdOfNode(nodes, edge.target);
      const sourceProc = procOf(edge.source);
      const targetProc = procOf(edge.target);
      if (sourceMat !== 'Heat' && targetMat !== 'Heat') continue;
      const procId = sourceProc ? edge.source : targetProc ? edge.target : undefined;
      const proc = procId ? procOf(procId) : undefined;
      if (!procId
        || failedLinearDriverIds.has(procId)
        || isTemperatureProcess(proc)
        || (edge.data as { thermalPending?: boolean } | undefined)?.thermalPending) continue;
      const heatNodeId = sourceMat === 'Heat' ? edge.source : edge.target;
      if (failedLinearMaterialIds.has(heatNodeId)) continue;
      // 该 Heat 账本存在直接或经搬热链连接的可调热源时，普通过程的首遍流量不能把
      // 账本激活为温度约束。温度先由内部闭合热账求出；随后整个 Heat
      // 需求会作为隐藏消费者回灌线性核，由所有热源共同承接。
      if (demandDrivenHeatNodeIds.has(heatNodeId)) continue;
      const flow = edgeFlowValue(edge, procId, heatNodeId);
      if (flow == null) continue;
      const eq = equationForHeat(heatNodeId);
      anchoredHeatNodes.add(heatNodeId);
      eq.constant += sourceMat === 'Heat' ? -flow : flow;
    }

    for (const procNode of procNodes) {
      if (failedLinearDriverIds.has(procNode.id)) continue;
      const pd = procNode.data as ProcessNodeData;
      const proc = processById.get(pd.processId);
      if (!proc) continue;
      if (isTemperatureChangeProcessId(proc.id)) {
        const cfg = normalizeTemperatureChangeNodeConfig(pd.temperatureChange);
        if (cfg.heatMode === 'ignore') continue;
        const temperaturePorts = temperatureChangeNodePorts(pd.temperatureChange, proc.id);
        const inEdge = edges.find((e) => e.target === procNode.id && materialIdOfNode(nodes, e.source) === cfg.materialId);
        const outEdges = edges.filter((e) => e.source === procNode.id && materialIdOfNode(nodes, e.target) !== 'Heat');
        const outEdge = outEdges[0];
        const heatEdge = edges.find((e) => (e.source === procNode.id || e.target === procNode.id)
          && materialIdOfNode(nodes, e.source === procNode.id ? e.target : e.source) === 'Heat');
        expectThermalEdge(heatEdge);
        // 反推温度必须使用线性求解器已确定的实际物料流量。
        // 流量欠定时不能退回端口单位系数，否则会把整条 Heat 流
        // 除以伪造的 1 g/s，得到极端温度。
        const flow = heatSolvedTemperatureIds.has(procNode.id)
          ? heatSolvedTemperatureFlow.get(procNode.id)
          : inEdge
            ? edgeThermalFlowValue(inEdge, procNode.id, inEdge.source)
            : outEdge
              ? edgeThermalFlowValue(outEdge, procNode.id, outEdge.target)
              : undefined;
        const flowIsLinear = heatSolvedTemperatureIds.has(procNode.id)
          ? heatSolvedTemperatureFlow.has(procNode.id)
          : inEdge
            ? isDemandEligibleLinearFlow(
                procNode.id,
                linearResultForCanvasEdge(procNode.id, inEdge.source, inEdge),
              )
            : outEdge
              ? isDemandEligibleLinearFlow(
                  procNode.id,
                  linearResultForCanvasEdge(procNode.id, outEdge.target, outEdge),
                )
              : false;
        const heatPending = !!(heatEdge?.data as { thermalPending?: boolean } | undefined)?.thermalPending;
        const solveIntent = cfg.fromCMode === 'fromHeat'
          || cfg.toCMode === 'fromHeat'
          || materialExplicitlySolvesHeat(inEdge?.source)
          || outEdges.some((edge) => materialExplicitlySolvesHeat(edge.target));
        const inverseSolution = inverseSolutions.get(procNode.id);
        if (inverseSolution && heatEdge && flow != null && flow > EPS) {
          const heatNodeId = materialIdOfNode(nodes, heatEdge.source) === 'Heat' ? heatEdge.source : heatEdge.target;
          const signedHeat = inverseSolution.heatReleasedKDTUPerSPerGs * flow;
          const eq = equationForHeat(heatNodeId);
          eq.constant += signedHeat;
          anchoredHeatNodes.add(heatNodeId);
          thermalTerms.push({
            edgeId: heatEdge.id,
            heatNodeId,
            coeffs: new Map(),
            constant: signedHeat,
            demandEligible: false,
            formulaComplete: true,
          });
        } else if (temperaturePorts.meta.plan.phaseChanged && cfg.fromCMode === 'manual' && cfg.toCMode === 'manual') {
          if (heatEdge) {
            const heatNodeId = materialIdOfNode(nodes, heatEdge.source) === 'Heat' ? heatEdge.source : heatEdge.target;
            const heatFlow = edgeThermalFlowValue(heatEdge, procNode.id, heatNodeId);
            if (heatFlow != null) {
              const eq = equationForHeat(heatNodeId);
              eq.constant += materialIdOfNode(nodes, heatEdge.source) === 'Heat' ? -heatFlow : heatFlow;
              anchoredHeatNodes.add(heatNodeId);
            }
          }
        } else if (!heatPending || solveIntent || temperatureChangeProcessDirection(proc.id) !== 'legacy') {
          addThermalContribution(
            heatEdge,
            flow,
            cfg.materialId,
            inEdge?.source,
            outEdge?.target,
            hasTemperatureChangeFromC(pd.temperatureChange) ? cfg.fromC : undefined,
            hasTemperatureChangeToC(pd.temperatureChange) ? cfg.toC : undefined,
            procNode.id,
            false,
            flowIsLinear,
          );
        }
      } else if (proc.kind === 'transition') {
        const transitionCfg = normalizeTransitionNodeConfig(proc.id, pd.transition);
        const inputMaterialId = proc.inputs[0]?.materialId;
        const sourceThermalMaterialId = transitionThermalMaterialId(proc.id) ?? inputMaterialId;
        const inEdge = inputMaterialId
          ? edges.find((e) => e.target === procNode.id && materialIdOfNode(nodes, e.source) === inputMaterialId)
          : undefined;
        const heatEdge = edges.find((e) => (e.source === procNode.id || e.target === procNode.id)
          && materialIdOfNode(nodes, e.source === procNode.id ? e.target : e.source) === 'Heat');
        if (transitionCfg.heatMode !== 'ignore') expectThermalEdge(heatEdge);
        const inverseTransition = transitionCfg.fromCMode === 'fromHeat' || transitionCfg.phaseCMode === 'fromHeat';
        const transitionMaterialFlow = inEdge ? linEdge.get(`${procNode.id}|${inEdge.source}`) : undefined;
        const flowIsLinear = isDemandEligibleLinearFlow(procNode.id, transitionMaterialFlow);
        const flow = inverseTransition
          ? transitionMaterialFlow?.determined && transitionMaterialFlow.value > EPS
            ? transitionMaterialFlow.value
            : undefined
          : inEdge
            ? edgeThermalFlowValue(inEdge, procNode.id, inEdge.source)
            : undefined;
        if (inverseTransition && flow == null) {
          inverseTemperatureSolveErrors.set(procNode.id, '相变流量数据还待求，无法反推温度');
        }
        const heatPending = !!(heatEdge?.data as { thermalPending?: boolean } | undefined)?.thermalPending;
        const heatPinned = heatEdgeHasPinnedHeat(heatEdge);
        const outputEdges = edges.filter((e) => e.source === procNode.id && materialIdOfNode(nodes, e.target) !== 'Heat');
        const primaryOutputEdge = outputEdges[0];
        const phaseSolvesFromHeat = transitionCfg.phaseCMode === 'fromHeat';
        const solveIntent = transitionCfg.fromCMode === 'fromHeat'
          || transitionCfg.phaseCMode === 'fromHeat'
          || materialExplicitlySolvesHeat(inEdge?.source)
          || edges.some((e) => e.source === procNode.id && materialExplicitlySolvesHeat(e.target))
          || heatPinned;
        if (transitionCfg.heatMode !== 'ignore' && (!heatPending || solveIntent)) {
          addThermalContribution(
            heatEdge,
            flow,
            sourceThermalMaterialId,
            inEdge?.source,
            phaseSolvesFromHeat ? primaryOutputEdge?.target : undefined,
            hasTransitionFromC(pd.transition) ? transitionCfg.fromC : undefined,
            !phaseSolvesFromHeat && hasEffectiveTransitionPhaseC(proc.id, pd.transition) ? transitionCfg.phaseC : undefined,
            procNode.id,
            heatPinned,
            flowIsLinear,
          );
          if (phaseSolvesFromHeat) continue;
          for (const outEdge of outputEdges) {
            const outputMaterialId = materialIdOfNode(nodes, outEdge.target);
            const outputFlow = edgeThermalFlowValue(outEdge, procNode.id, outEdge.target)
              ?? (flow != null ? flow * (rateOf(outEdge).rate ?? 0) : undefined);
            addThermalContribution(
              heatEdge,
              outputFlow,
              outputMaterialId,
              undefined,
              outEdge.target,
              transitionCfg.phaseC,
              undefined,
              procNode.id,
              heatPinned,
              flowIsLinear,
            );
          }
        }
      }
    }

    // 同一 Heat 节点若同时接收热学过程放出的热、又向另一热学过程供热，且没有任何
    // 图外端口，就代表用户画出的内部换热闭环。此时 Heat 节点本身就是 ΣQ=0 的方程，
    // 不应再要求用户额外钉一个“0 热量”才能求出两股物流的共同温度。
    for (const node of nodes) {
      if (node.data.kind !== 'material' || (node.data as MaterialNodeData).materialId !== 'Heat') continue;
      if (settlementContext.externalPort(node.id, node.data) != null || settlementContext.settlement(node.id, node.data) === 'breakpoint') continue;
      const receivesInternalHeat = edges.some((edge) => edge.target === node.id && isTemperatureProcess(procOf(edge.source)));
      const suppliesInternalHeat = edges.some((edge) => edge.source === node.id && isTemperatureProcess(procOf(edge.target)));
      const mustUseProducedHeat = settlementContext.settlement(node.id, node.data) === 'all'
        && edges.some(edge => edge.target === node.id && procOf(edge.source));
      if ((receivesInternalHeat && suppliesInternalHeat) || mustUseProducedHeat) {
        anchoredHeatNodes.add(node.id);
        strictHeatEquationNodes.add(node.id);
      }
    }

    const activeThermalEquationIds = new Set([...anchoredHeatNodes].filter((heatNodeId) => {
      const equation = heatEquations.get(heatNodeId);
      // Constant-only rows are a constraint only for an explicit Heat pin or
      // an internal closed ledger. A lone Heating/Cooling leaf is intentionally
      // an external Heat endpoint and merely publishes its computed flow.
      return !!equation && (equation.coeffs.size > 0 || strictHeatEquationNodes.has(heatNodeId));
    }));
    const thermalEquationSolution = solveScalarEquationComponents(heatEquations, activeThermalEquationIds);
    const solvedTemperatures = thermalEquationSolution.solved;
    const conflictingHeatNodeIds = new Set(
      thermalEquationSolution.conflicts.flatMap((component) => component.equationIds),
    );
    // 只有不含任何温度变量的纯常数热账，才允许先用已知 pending 放热驱动
    // 可调消费者再重解。变量方程互相矛盾时必须原样保留冲突，不能借反馈绕过。
    const constantConflictHeatNodeIds = new Set(
      thermalEquationSolution.conflicts
        .filter((component) => component.variableKeys.length === 0)
        .flatMap((component) => component.equationIds),
    );
    for (const component of thermalEquationSolution.conflicts) {
      const memberNodeIds = Array.from(new Set(component.variableKeys.flatMap((key) => (
        temperatureUnknownMembers.get(key) ?? []
      ))));
      const variableNames = Array.from(new Set(memberNodeIds.flatMap((nodeId) => {
        const node = nodeById.get(nodeId);
        const temperature = node?.data.kind === 'material'
          ? (node.data as MaterialNodeData).temperature
          : undefined;
        return validTemperatureVariableRef(temperature) ? [temperature.variableName] : [];
      })));
      const subjectIds = Array.from(new Set([...component.equationIds, ...memberNodeIds]));
      diagnostics.push({
        id: `thermal.equation-conflict:${component.equationIds.slice().sort().join(':')}`,
        code: 'thermal.equation-conflict',
        source: 'thermal',
        severity: 'error',
        blocking: true,
        subjects: subjectIds.map((nodeId, index) => ({
          nodeId,
          role: index < component.equationIds.length ? 'cause' as const : 'affected' as const,
        })),
        evidence: [{
          kind: 'thermal-equation',
          heatNodeIds: [...component.equationIds],
          variableKeys: [...component.variableKeys],
          reason: variableNames.length > 0 ? 'variable-conflict' : 'heat-balance',
          variableNames,
        }],
        remedies: [],
      });
    }
    for (const [key, tempC] of solvedTemperatures) {
      const memberNodeIds = temperatureUnknownMembers.get(key) ?? [];
      for (const nodeId of memberNodeIds) {
        if (!materialIgnoresHeat(nodeId)) heatSolvedMaterialTemperature.set(nodeId, tempC);
      }
    }
    for (const term of thermalTerms) {
      if (!term.formulaComplete) continue;
      if (conflictingHeatNodeIds.has(term.heatNodeId)) continue;
      let value = term.constant;
      let ready = true;
      for (const [key, coeff] of term.coeffs) {
        const solved = solvedTemperatures.get(key) ?? heatSolvedMaterialTemperature.get(key);
        if (solved == null) { ready = false; break; }
        value += coeff * solved;
      }
      if (ready && Number.isFinite(value)) {
        solvedThermalTermValues.set(term, value);
        heatSolvedEdgeSignedFlow.set(term.edgeId, (heatSolvedEdgeSignedFlow.get(term.edgeId) ?? 0) + value);
      }
    }
    for (const [edgeId, signedFlow] of heatSolvedEdgeSignedFlow) heatSolvedEdgeFlow.set(edgeId, Math.abs(signedFlow));
    // 反推模式的 Heat 端口只是一条待求关系，吸热/放热必须由最终焓差的符号决定。
    // signedFlow > 0 表示物质降温并向 Heat 节点放热；signedFlow < 0 表示升温吸热。
    for (const procId of heatSolvedTemperatureIds) {
      if (failedLinearDriverIds.has(procId)) continue;
      if (inverseSolutions.has(procId)) continue;
      const procNode = nodes.find((n) => n.id === procId);
      if (!procNode || procNode.data.kind !== 'process') continue;
      const cfg = normalizeTemperatureChangeNodeConfig((procNode.data as ProcessNodeData).temperatureChange);
      const materialIn = edges.find((e) => e.target === procId && materialIdOfNode(nodes, e.source) === cfg.materialId);
      const materialOut = edges.find((e) => e.source === procId && materialIdOfNode(nodes, e.target) === cfg.materialId);
      const solvesInput = cfg.fromCMode === 'fromHeat' && cfg.toCMode !== 'fromHeat';
      const solvedMaterialNodeId = solvesInput ? materialIn?.source : materialOut?.target;
      const solvedC = solvedMaterialNodeId ? heatSolvedMaterialTemperature.get(solvedMaterialNodeId) : undefined;
      if (solvedC == null || !Number.isFinite(solvedC)) continue;
      const heatEdge = edges.find((e) => (e.source === procId || e.target === procId)
        && materialIdOfNode(nodes, e.source === procId ? e.target : e.source) === 'Heat');
      const signedFlow = heatEdge ? heatSolvedEdgeSignedFlow.get(heatEdge.id) : undefined;
      const materialFlow = heatSolvedTemperatureFlow.get(procId);
      if (signedFlow == null || materialFlow == null || materialFlow <= EPS) continue;
      const exact = solveTemperatureChangeFromHeat({
        materialId: cfg.materialId,
        flowGs: materialFlow,
        knownSide: solvesInput ? 'output' : 'input',
        knownC: solvesInput ? cfg.toC : cfg.fromC,
        heatReleasedKDTUPerS: signedFlow,
      });
      if (exact.solvedC == null || !exact.plan) {
        inverseTemperatureSolveErrors.set(procId, exact.error ?? '现有热量无法反推温度');
        continue;
      }
      const heatSide = signedFlow != null && signedFlow < -EPS
        ? 'input'
        : signedFlow != null && signedFlow > EPS
          ? 'output'
          : cfg.heatSide;
      const solvedConfig = normalizeTemperatureChangeNodeConfig({
        ...cfg,
        ...(solvesInput ? { fromC: exact.solvedC } : { toC: exact.solvedC }),
        heatSide,
      });
      heatSolvedTemperatureConfig.set(procId, solvedConfig);
      heatSolvedMaterialTemperature.set(solvedMaterialNodeId!, exact.solvedC);
      derivedInverseSolutions.set(procId, {
        config: solvedConfig,
        heatReleasedKDTUPerSPerGs: signedFlow / materialFlow,
      });
    }

    // 第一阶段只让真正的内部闭合 Heat 账求温度。随后把 thermalPending
    // 边中已经由确定温差与物料流算出的净需求/供给回灌线性核：需求反求
    // 可调热源，供给反求下游热系统。反馈 LP 后必须用同一批来源边的新
    // 实际流量重新核对，避免并行路线变化发布陈旧热量。
    if (derivedInverseSolutions.size === 0) {
      type ThermalLedger =
        | { kind: 'complete'; demand: number }
        | { kind: 'incomplete'; hasEligibleTerm: boolean };
      const ledgerOf = (heatNodeId: string): ThermalLedger => {
        const ledgerTerms = thermalTerms.filter((term) => term.heatNodeId === heatNodeId);
        const hasEligibleTerm = ledgerTerms.some((term) => term.demandEligible);
        if (conflictingHeatNodeIds.has(heatNodeId)) return { kind: 'incomplete', hasEligibleTerm };
        const expectedEdgeIds = expectedThermalEdgeIdsByHeatNode.get(heatNodeId);
        if (!expectedEdgeIds?.size
          || ledgerTerms.length === 0
          || [...expectedEdgeIds].some((edgeId) => !ledgerTerms.some((term) => term.edgeId === edgeId))
          || ledgerTerms.some((term) => !term.demandEligible || !solvedThermalTermValues.has(term))) {
          return { kind: 'incomplete', hasEligibleTerm };
        }
        const signedThermalFlow = ledgerTerms.reduce((sum, term) => (
          sum + solvedThermalTermValues.get(term)!
        ), 0);
        if (!Number.isFinite(signedThermalFlow)) return { kind: 'incomplete', hasEligibleTerm };
        return { kind: 'complete', demand: Math.max(0, -signedThermalFlow) };
      };
      const ledgerByHeatNode = new Map<string, ThermalLedger>();
      for (const heatNodeId of new Set([
        ...demandDrivenHeatNodeIds,
        ...(thermalFeedback?.demands.keys() ?? []),
      ])) {
        ledgerByHeatNode.set(heatNodeId, ledgerOf(heatNodeId));
      }

      type ThermalSupplyLedger =
        | { kind: 'complete'; supply: number }
        | { kind: 'incomplete' };
      const pendingThermalEdgeIds = new Set(edges.flatMap((edge) => (
        (edge.data as { thermalPending?: boolean } | undefined)?.thermalPending ? [edge.id] : []
      )));
      const pendingThermalEdgeIdsByHeatNode = new Map<string, Set<string>>();
      for (const edge of edges) {
        if (!pendingThermalEdgeIds.has(edge.id)) continue;
        const heatNodeId = materialIdOfNode(nodes, edge.source) === 'Heat'
          ? edge.source
          : materialIdOfNode(nodes, edge.target) === 'Heat'
            ? edge.target
            : undefined;
        if (!heatNodeId) continue;
        const edgeIds = pendingThermalEdgeIdsByHeatNode.get(heatNodeId) ?? new Set<string>();
        edgeIds.add(edge.id);
        pendingThermalEdgeIdsByHeatNode.set(heatNodeId, edgeIds);
      }
      const resolvedSupplyTermValue = (term: (typeof thermalTerms)[number]): number | undefined => {
        const solvedValue = solvedThermalTermValues.get(term);
        if (solvedValue != null) return solvedValue;
        // 首遍闭合账可能先以“系统规模 0”形成常数冲突；已知两端温度的
        // pending 放热项本身仍是完整常数，可先反馈给 LP 驱动消费者重解。
        return term.formulaComplete && term.coeffs.size === 0 && Number.isFinite(term.constant)
          ? term.constant
          : undefined;
      };
      const supplyLedgerOf = (
        heatNodeId: string,
        selectedEdgeIds: ReadonlySet<string>,
        allowInitialClosedConflict = false,
      ): ThermalSupplyLedger => {
        if ((!allowInitialClosedConflict && conflictingHeatNodeIds.has(heatNodeId)) || selectedEdgeIds.size === 0) {
          return { kind: 'incomplete' };
        }
        const selectedTerms = thermalTerms.filter((term) => (
          term.heatNodeId === heatNodeId && selectedEdgeIds.has(term.edgeId)
        ));
        if ([...selectedEdgeIds].some((edgeId) => !selectedTerms.some((term) => term.edgeId === edgeId))
          || selectedTerms.some((term) => (
            !term.demandEligible || !term.formulaComplete || resolvedSupplyTermValue(term) == null
          ))) {
          return { kind: 'incomplete' };
        }
        const signedThermalFlow = selectedTerms.reduce((sum, term) => (
          sum + resolvedSupplyTermValue(term)!
        ), 0);
        if (!Number.isFinite(signedThermalFlow)) return { kind: 'incomplete' };
        return { kind: 'complete', supply: Math.max(0, signedThermalFlow) };
      };
      const initialSupplyTermEdgeIds = new Map<string, ReadonlySet<string>>();
      const initialSupplies = new Map<string, number>();
      if (!thermalFeedback) {
        for (const heatNodeId of supplyDrivenHeatNodeIds) {
          // pending 边全部被排除在线性核之外，所以必须按完整集合核账；只挑
          // 已知正项会在旁路尚待求时伪造“可用净供给”并错误启动下游系统。
          const selectedEdgeIds = pendingThermalEdgeIdsByHeatNode.get(heatNodeId) ?? new Set<string>();
          if (selectedEdgeIds.size === 0) continue;
          const canBypassConflict = !conflictingHeatNodeIds.has(heatNodeId)
            || constantConflictHeatNodeIds.has(heatNodeId);
          const ledger = supplyLedgerOf(heatNodeId, selectedEdgeIds, canBypassConflict);
          if (ledger.kind === 'complete' && ledger.supply > EPS) {
            initialSupplyTermEdgeIds.set(heatNodeId, new Set(selectedEdgeIds));
            initialSupplies.set(heatNodeId, ledger.supply);
          }
        }
      }

      if (!thermalFeedback) {
        const partialHeatNodeIds = [...demandDrivenHeatNodeIds].filter((heatNodeId) => {
          const ledger = ledgerByHeatNode.get(heatNodeId);
          return ledger?.kind === 'incomplete' && ledger.hasEligibleTerm;
        });
        if (partialHeatNodeIds.length > 0) {
          return thermalFeedbackBlockedResult(
            partialHeatNodeIds,
            '同一热量账本仍有待求的温度或物料流，未按部分热量启动热源',
          );
        }
        const derivedThermalDemands = new Map<string, number>();
        for (const heatNodeId of demandDrivenHeatNodeIds) {
          const ledger = ledgerByHeatNode.get(heatNodeId);
          if (ledger?.kind === 'complete' && ledger.demand > EPS) {
            derivedThermalDemands.set(heatNodeId, ledger.demand);
          }
        }
        // 固定需求替代的是该 Heat 的完整热学账本；同一节点不能再把其中
        // pending 正项作为另一份固定供给注入，否则会把同一热量计算两次。
        for (const heatNodeId of derivedThermalDemands.keys()) {
          initialSupplies.delete(heatNodeId);
          initialSupplyTermEdgeIds.delete(heatNodeId);
        }
        if (derivedThermalDemands.size > 0 || initialSupplies.size > 0) {
          return solveGraphPass(
            sourceNodes,
            sourceEdges,
            inverseSolutions,
            inversePass,
            options,
            pendingGraphForCurrentPass(),
            runtime,
            componentEvents,
            {
              iteration: 1,
              demands: derivedThermalDemands,
              supplies: initialSupplies,
              supplyTermEdgeIds: initialSupplyTermEdgeIds,
            },
          );
        }
      } else {
        const newlyPartialHeatNodeIds = [...demandDrivenHeatNodeIds].filter((heatNodeId) => {
          const ledger = ledgerByHeatNode.get(heatNodeId);
          return ledger?.kind === 'incomplete' && ledger.hasEligibleTerm;
        });
        if (newlyPartialHeatNodeIds.length > 0) {
          return thermalFeedbackBlockedResult(
            newlyPartialHeatNodeIds,
            '补热后的物料路线出现不完整热量账本，已停止发布部分热源运行量',
          );
        }
        const comparisonNodeIds = new Set([
          ...thermalFeedback.demands.keys(),
          ...[...demandDrivenHeatNodeIds].filter((heatNodeId) => {
            const ledger = ledgerByHeatNode.get(heatNodeId);
            return ledger?.kind === 'complete' && ledger.demand > EPS;
          }),
        ]);
        const incompleteHeatNodeIds = [...comparisonNodeIds].filter((heatNodeId) => (
          ledgerByHeatNode.get(heatNodeId)?.kind !== 'complete'
        ));
        if (incompleteHeatNodeIds.length > 0) {
          return thermalFeedbackBlockedResult(
            incompleteHeatNodeIds,
            '补热后的物料流使热量需求变为待求，已停止发布旧的热源运行量',
          );
        }
        const nextDemands = new Map<string, number>();
        for (const heatNodeId of comparisonNodeIds) {
          const ledger = ledgerByHeatNode.get(heatNodeId);
          if (ledger?.kind === 'complete') nextDemands.set(heatNodeId, ledger.demand);
        }
        const incompleteSupplyNodeIds: string[] = [];
        const nextSupplies = new Map<string, number>();
        for (const [heatNodeId, selectedEdgeIds] of thermalFeedback.supplyTermEdgeIds) {
          if ((nextDemands.get(heatNodeId) ?? 0) > EPS) continue;
          const ledger = supplyLedgerOf(heatNodeId, selectedEdgeIds);
          if (ledger.kind === 'incomplete') {
            incompleteSupplyNodeIds.push(heatNodeId);
          } else {
            nextSupplies.set(heatNodeId, ledger.supply);
          }
        }
        if (incompleteSupplyNodeIds.length > 0) {
          return thermalFeedbackBlockedResult(
            incompleteSupplyNodeIds,
            '热量供给反馈后的物料流变为待求，已停止发布旧的系统运行量',
          );
        }
        const feedbackMapsClose = (
          previousMap: ReadonlyMap<string, number>,
          nextMap: ReadonlyMap<string, number>,
        ) => [...new Set([
          ...previousMap.keys(),
          ...nextMap.keys(),
        ])].every((heatNodeId) => {
          const previous = previousMap.get(heatNodeId) ?? 0;
          const next = nextMap.get(heatNodeId) ?? 0;
          const tolerance = Math.max(EPS, Math.max(1, Math.abs(previous), Math.abs(next)) * 1e-6);
          return Math.abs(previous - next) <= tolerance;
        });
        const feedbackIsStable = feedbackMapsClose(thermalFeedback.demands, nextDemands)
          && feedbackMapsClose(thermalFeedback.supplies, nextSupplies);
        if (!feedbackIsStable) {
          if (thermalFeedback.iteration >= MAX_THERMAL_FEEDBACK_ITERATIONS) {
            return thermalFeedbackBlockedResult(
              [...new Set([...comparisonNodeIds, ...thermalFeedback.supplyTermEdgeIds.keys()])],
              '热量供需在联合求解后仍未稳定，请增加物料流量或路线约束',
            );
          }
          return solveGraphPass(
            sourceNodes,
            sourceEdges,
            inverseSolutions,
            inversePass,
            options,
            pendingGraphForCurrentPass(),
            runtime,
            componentEvents,
            {
              iteration: thermalFeedback.iteration + 1,
              demands: nextDemands,
              supplies: nextSupplies,
              supplyTermEdgeIds: thermalFeedback.supplyTermEdgeIds,
            },
          );
        }
      }
    }
  }

  // 隐藏驱动过程(material→material 驱动边,id 以 :driver 结尾)的吞吐折进物质平衡 —— 否则驱动边的消耗/产出
  //  (蛋转化吃蛋出肉壳、自然掉落吃生长度出作物…)不计入净流量,源物质会被误显为盈余、产物不显示。
  //  dir:'in'=该物质被驱动消耗(计入 outflow),'out'=被驱动产出(计入 inflow)。
  const drvIn = new Map<string, number>();   // matNodeId → 被驱动消耗量
  const drvOut = new Map<string, number>();  // matNodeId → 被驱动产出量
  const hiddenFlowUnknown = new Set<string>(); // matNodeId → 有未定的隐藏驱动/管线流,净额不能按 0 折算
  for (const e of lin.edges) {
    // 隐藏相变/掉落转换与运输过程都参与各真实物质节点的本地账本。
    if (!e.driver.endsWith(':driver') && !e.driver.endsWith(':pool')) continue;
    if (e.materialFlow) {
      const { input, output } = e.materialFlow;
      if (!input.determined || !output.determined) {
        hiddenFlowUnknown.add(e.material);
        continue;
      }
      drvIn.set(e.material, (drvIn.get(e.material) ?? 0) + input.value);
      drvOut.set(e.material, (drvOut.get(e.material) ?? 0) + output.value);
      continue;
    }
    if (!e.determined) {
      hiddenFlowUnknown.add(e.material);
      continue;
    }
    const m = e.dir === 'in' ? drvIn : drvOut;
    m.set(e.material, (m.get(e.material) ?? 0) + e.value);
  }

  // Each endpoint remains an internal transfer in its local balance. Only a pool
  // with no deposit endpoint has a separate automatic source to report externally.
  const poolAgg = new Map<string, PoolBalanceEntry>();
  const poolPorts: PoolPortEntry[] = [];
  for (const node of nodes) {
    if (node.data.kind !== 'material') continue;
    const data = normalizeTransportData(node.data);
    const transport = data.transport;
    if (!transport?.role) continue;
    const poolName = transport.channel;
    const poolNodeId = `channel:${poolName}`;
    const localEdge = linEdge.get(`${node.id}:pool|${node.id}`);
    const determined = !!localEdge?.determined && isAnchoredNode(node.id)
      && !failedLinearMaterialIds.has(node.id) && !unverifiedMaterialIds.has(node.id);
    const flow = determined ? localEdge!.value : 0;
    const indeterminateReason = localEdge?.indeterminateReason;
    const key = transportPoolKeyOf(data)!;
    const aggregate = poolAgg.get(key) ?? {
      poolNodeId, materialId: data.materialId, itemMaterial: data.itemMaterial,
      deposited: 0, withdrawn: 0, net: 0, determined: true,
    };
    if (determined && aggregate.determined) {
      if (transport.role === 'deposit') aggregate.deposited += flow;
      else aggregate.withdrawn += flow;
    } else {
      aggregate.determined = false;
      aggregate.indeterminateReason = mergeIndeterminateReasons([aggregate.indeterminateReason, indeterminateReason]);
      aggregate.deposited = 0;
      aggregate.withdrawn = 0;
    }
    poolAgg.set(key, aggregate);
    poolPorts.push({
      edgeId: node.id, matNodeId: node.id, poolNodeId, poolName,
      materialId: data.materialId, itemMaterial: data.itemMaterial, role: transport.role,
      value: flow, determined, ...(indeterminateReason ? { indeterminateReason } : {}),
    });
  }
  const automaticPoolInputs = new Set(graph.boundaries
    .filter((boundary) => boundary.importOnly && boundary.directionOrigin === 'model')
    .map((boundary) => boundary.material));
  const externalByMaterial = new Map(lin.externals.map((external) => [external.material, external]));
  const poolBalance: PoolBalanceEntry[] = [...poolAgg.entries()].map(([key, entry]) => {
    const result = { ...entry, net: entry.deposited - entry.withdrawn };
    if (!automaticPoolInputs.has(key)) return result;
    const external = externalByMaterial.get(key);
    const determined = !!external?.determined && Number.isFinite(external.value)
      && isAnchoredNode(firstTransportNode.get(key) ?? '')
      && !failedLinearMaterialIds.has(key) && !unverifiedMaterialIds.has(key);
    return {
      ...result,
      autoInput: {
        value: determined ? Math.max(0, external!.value) : 0,
        determined,
        ...(external?.indeterminateReason ? { indeterminateReason: external.indeterminateReason } : {}),
      },
    };
  });

  // 过约束冲突 → 把 IIS(互不相容的固定值)映射成要高亮的节点 + 给用户的说明
  let conflict: ConflictInfo | null = null;
  if (lin.status === 'conflict' && lin.conflict) {
    const nodeIds: string[] = [];
    const messages: string[] = [];
    for (const did of lin.conflict.driverIds) {
      const maintenanceOwner = procNodes.find((node) => generatorTuneMaintenanceDriverId(node.id) === did);
      const canvasDriverId = maintenanceOwner?.id ?? did;
      const n = nodes.find((nn) => nn.id === canvasDriverId);
      if (!n || n.data.kind !== 'process') continue;
      const pd = n.data as ProcessNodeData;
      const proc = processById.get(pd.processId);
      nodeIds.push(canvasDriverId);
      const unit = pd.testDriver ? '份' : processScaleUnitLabel(proc) || '台';
      // 用户固定数量 / 动植物取整后凑不出。
      const label = maintenanceOwner ? `调校维护 ${pd.count ?? 0} ${unit}`
        : (pd.pinned && pd.count != null) ? `钉死 ${pd.count} ${unit}`
        : `整数台数`;
      messages.push(`${processNodeDisplayName(pd, proc)} ${label}`);
    }
    for (const mid of lin.conflict.materialIds) {
      const matNode = nodes.find((nn) => nn.id === mid);
      const matMid = (matNode?.data as { materialId?: string })?.materialId;
      const matName = matNode?.data.kind === 'material'
        ? materialNodeDisplayName(matNode.data as MaterialNodeData)
        : nameOf(matMid ?? '');
      // 冲突里的外部口 = 该物质节点上的固定值或严格方向口;高亮物质节点本身(无独立外部节点)。
      const ep = matNode?.data.kind === 'material' ? settlementContext.externalPort(matNode.id, matNode.data) : undefined;
      if (ep?.mode === 'pin') {
        nodeIds.push(mid);
        messages.push(`${matName} ${ep.value < 0 ? '输入' : '输出'} ${flowLabel(matMid, Math.abs(ep.value))}`);
      } else if (ep?.mode === 'balance' && ep.dir) {
        nodeIds.push(mid);
        messages.push(`${matName} 被设为外部${ep.dir === 'in' ? '输入' : '输出'},但当前计算需要反向流动`);
      }
    }
    if (messages.length) conflict = { nodeIds, messages };
  }
  // 兼容旧节点状态环：结构化诊断是新的事实来源，ConflictInfo 暂时只作为高亮适配器保留。
  const confirmedProcessingMaterials = new Set(diagnostics.filter(diagnostic => diagnostic.code === 'solver.processing-blocked')
    .flatMap(diagnostic => diagnostic.checks?.filter(check => check.confidence === 'confirmed').map(check => check.nodeId) ?? []));
  const explainedProcessingMaterials = new Set(conflictComponents
    .filter(component => component.materials.some(material => confirmedProcessingMaterials.has(material)))
    .flatMap(component => component.activeGraph.mustProcessMaterials ?? []));
  // The generic failed solve marks every Process All row. A structural proof
  // identifies actual blockers; unrelated all-processing rows are not causes.
  const materialSurplusIssues = (lin.materialSurplusIssues ?? []).filter(issue => (
    !explainedProcessingMaterials.has(issue.material) || confirmedProcessingMaterials.has(issue.material)
  ));
  for (const diagnostic of diagnostics) {
    if (!diagnostic.blocking || diagnostic.code !== 'thermal.equation-conflict') continue;
    for (const subject of diagnostic.subjects) {
      const node = nodeById.get(subject.nodeId);
      if (node?.data.kind === 'material' && node.data.materialId === 'Heat'
        && settlementContext.settlement(node.id, node.data) === 'all'
        && !materialSurplusIssues.some(issue => issue.material === node.id)) {
        materialSurplusIssues.push({ material: node.id, reason: 'must-use-conflict' });
      }
    }
  }
  const mustUseConflicts = materialSurplusIssues.filter((issue) => issue.reason === 'must-use-conflict');
  if (mustUseConflicts.length) {
    conflict = {
      nodeIds: [...new Set([...(conflict?.nodeIds ?? []), ...mustUseConflicts.map((issue) => issue.material)])],
      messages: [...(conflict?.messages ?? []), runtimeT('detail', 'material.surplus.issues.must-use-conflict',
        '当前条件下无法同时满足“全部处理”和图中的已填数量，请检查来料或补充去处。')],
    };
  }
  const diagnosticNodeIds = diagnostics
    .filter((diagnostic) => diagnostic.blocking)
    .flatMap((diagnostic) => diagnostic.subjects.map((subject) => subject.nodeId));
  if (diagnosticNodeIds.length) {
    conflict = {
      nodeIds: Array.from(new Set([...(conflict?.nodeIds ?? []), ...diagnosticNodeIds])),
      messages: conflict?.messages.length ? conflict.messages : ['当前设置无法同时成立'],
    };
  }

  // 净流量：每物质（仅在产/耗两侧台数都已知时判定，避免把"比例未解"误报为缺口）
  const balance: BalanceEntry[] = [];
  const materialSurplusBalances = (lin.materialSurplusBalances ?? []).filter((entry) => (
    matIds.has(entry.material) && !unverifiedMaterialIds.has(entry.material)
      && !failedLinearMaterialIds.has(entry.material)
  )).map((entry) => ({ ...entry, determined: entry.determined && isAnchoredNode(entry.material) }));
  const materialSurplusByNode = new Map(materialSurplusBalances.map((entry) => [entry.material, entry]));
  const netByMat = new Map<string, number>(); // matNodeId → net（供物质节点 / 平衡节点显示）
  for (const n of nodes) {
    if (failedLinearMaterialIds.has(n.id)) continue;
    if (n.data.kind !== 'material') continue;
    // 并列整数兜底方案只给出一个内部代表点；断点实际从哪一口外补尚未唯一确定，
    // 因而不能把该代表点的净额发布成确定的画布输入/输出。
    if (fallbackAmbiguousBoundaries.has(n.id)) continue;
    const materialId = (n.data as MaterialNodeData).materialId;
    // thermalPending 边不能进入普通线性物质求解，但热量方程已经求出的边必须回填 Heat 净额。
    // 未求出的边也纳入此处，让整个 Heat 净额保持待求而不是把其当成 0。
    const pendingHeatEdges = materialId === 'Heat'
      ? edges.filter((e) => (e.data as { thermalPending?: boolean } | undefined)?.thermalPending
        && (e.source === n.id || e.target === n.id))
      : [];
    const pendingHeatProduces = (edge: Edge): boolean => {
      const signed = heatSolvedEdgeSignedFlow.get(edge.id);
      return signed != null ? signed > EPS : edge.target === n.id && procIds.has(edge.source);
    };
    const pendingHeatConsumes = (edge: Edge): boolean => {
      const signed = heatSolvedEdgeSignedFlow.get(edge.id);
      return signed != null ? signed < -EPS : edge.source === n.id && procIds.has(edge.target);
    };
    const prods = [
      ...(producersOf.get(n.id) ?? []),
      ...pendingHeatEdges.filter(pendingHeatProduces),
    ];
    const cons = [
      ...(consumersOf.get(n.id) ?? []),
      ...pendingHeatEdges.filter(pendingHeatConsumes),
    ];
    if (hiddenFlowUnknown.has(n.id) || unverifiedMaterialIds.has(n.id)) continue;
    // 逐边流量：合并节点(多配方/多食物小动物)取线性解 linEdge(确定才计);其余=台数×每单位速率。任一未知→跳过该物质(不误报缺口)。
    const edgeFlow = (e: Edge, procId: string): number | null => {
      if (materialId === 'Heat') {
        const solvedHeat = heatSolvedEdgeFlow.get(e.id);
        if (solvedHeat != null) return solvedHeat;
        if ((e.data as { thermalPending?: boolean } | undefined)?.thermalPending) return null;
      }
      if ((e.data as { generatorTuneMaintenance?: boolean } | undefined)?.generatorTuneMaintenance) {
        const le = linearResultForCanvasEdge(procId, n.id, e);
        return le?.determined ? le.value : null;
      }
      if (mergedProcIds.has(procId)) { const le = linearResultForCanvasEdge(procId, n.id, e); return le?.determined ? le.value : null; }
      // 净额确定不代表断点两侧吞吐也确定；单配方仍按各端口速率计算，避免重复端口多计。
      if (linEdge.get(`${procId}|${n.id}`)?.materialFlow && !linearResultForCanvasEdge(procId, n.id, e)?.determined) return null;
      const cnt = counts.get(procId); return cnt == null ? null : cnt * (rateOf(e).rate ?? 0);
    };
    let produced = 0, consumed = 0, flowsKnown = true;
    for (const e of prods) { const f = edgeFlow(e, e.source); if (f == null) { flowsKnown = false; break; } produced += f; }
    if (flowsKnown) for (const e of cons) { const f = edgeFlow(e, e.target); if (f == null) { flowsKnown = false; break; } consumed += f; }
    if (!flowsKnown) continue;
    let ledger = materialSurplusByNode.get(n.id);
    // A pending thermal port is resolved after the linear solve. Certify the
    // complete, known heat ledger here instead of publishing its partial LP row
    // as either zero surplus or an undetermined result forever.
    if (materialId === 'Heat' && settlementContext.settlement(n.id, n.data) === 'all' && !ledger?.determined) {
      if (conflict) continue;
      const requestedExport = n.data.externalPort?.mode === 'pin' ? Math.max(0, n.data.externalPort.value) : 0;
      const physicalNet = produced + (drvOut.get(n.id) ?? 0) - consumed - (drvIn.get(n.id) ?? 0);
      const surplus = Math.max(0, physicalNet - requestedExport);
      if (surplus > Math.max(EPS, Math.max(produced, consumed, requestedExport) * 1e-7)) {
        materialSurplusIssues.push({ material: n.id, reason: 'must-use-conflict' });
        conflict = { nodeIds: [n.id], messages: [runtimeT('detail', 'material.surplus.issues.must-use-conflict',
          '当前条件下无法同时满足“全部处理”和图中的已填数量，请检查来料或补充去处。')] };
        continue;
      }
      ledger = { material: n.id, policy: 'all', requestedExport,
        actualExport: Math.min(requestedExport, Math.max(0, physicalNet)),
        actualImport: Math.max(0, -physicalNet), surplus: 0, determined: isAnchoredNode(n.id) };
      materialSurplusByNode.set(n.id, ledger);
      const previous = materialSurplusBalances.findIndex(entry => entry.material === n.id);
      if (previous >= 0) materialSurplusBalances[previous] = ledger;
      else materialSurplusBalances.push(ledger);
    }
    if (settlementContext.settlement(n.id, n.data) === 'all' && !ledger?.determined) continue;
    const inflow = produced + (drvOut.get(n.id) ?? 0) + (ledger?.actualImport ?? extSupply.get(n.id) ?? 0);
    const outflow = consumed + (drvIn.get(n.id) ?? 0) + (ledger?.actualExport ?? extDemand.get(n.id) ?? 0);
    // Keep the existing pin + net = actual external exchange contract for
    // diagnostics and non-UI consumers. Actual imports are not zero net merely
    // because they satisfy consumption; the separate ledger carries stock.
    const pinValue = n.data.externalPort?.mode === 'pin' ? n.data.externalPort.value : 0;
    const net = ledger
      ? ledger.actualExport + ledger.surplus - ledger.actualImport - pinValue
      : inflow - outflow;
    const actualInput = Math.max(0, -(pinValue + net));
    const actualOutput = Math.max(0, pinValue + net);
    // Availability is not physical throughput. Keep pin+net for compatibility,
    // but never add an unused input allowance to the displayed material flow.
    const flow = !ledger && n.data.externalPort?.mode === 'pin'
      ? Math.max(produced + (drvOut.get(n.id) ?? 0) + actualInput,
        consumed + (drvIn.get(n.id) ?? 0) + actualOutput)
      : Math.max(inflow, outflow);
    netByMat.set(n.id, net);
    // 净额(pin 已计入 extSupply/extDemand;balance/开口端 = 该物质净盈亏)直接挂物质节点显示,无独立外部节点。
    if (flow > 1e-3 || ledger?.determined || n.data.externalPort?.mode === 'pin') balance.push({
      nodeId: n.id, materialId, net, flow, hasProducer: prods.length > 0,
      ...(ledger?.determined ? {
        externalInput: ledger.actualImport, externalOutput: ledger.actualExport + ledger.surplus, surplus: ledger.surplus,
      } : n.data.externalPort?.mode === 'pin' || !settlementContext.isIntermediate(n.id) ? {
        externalInput: actualInput, externalOutput: actualOutput,
        surplus: Math.max(0, actualOutput - Math.max(0, pinValue)),
      } : {}),
    });
  }

  const newNodes = nodes.map((n) => {
    if (n.data.kind === 'process') {
      const pd = n.data as ProcessNodeData;
      // 钉死 ≤0 = 无效(老存档遗留:setProcessCount 曾把 0 也当钉死,导致台数被恒显 0、即便求解出真实值)→
      //  当作未钉:用求解值,并顺手清掉这个坏钉死标记(否则下次又被当钉死)。
      const pinnedValid = pd.pinned && pd.count != null && pd.count > 0;
      // 合并节点:钉死则显用户总台数；自由节点显 Σrecipe scale（欠定时仍显最小推荐值并标琥珀）。
      // 钉死/驱动节点显用户的精确值(求解返回的 scale 有浮点误差,如 7.9999);自由(求解)节点显算出的 scale
      const solved = counts.get(n.id);
      const proc = processById.get(pd.processId);
      const c = mergedProcIds.has(n.id)
        ? (proc?.entityId === SAP_TREE_ID ? 1 : pinnedValid ? pd.count : multiFoodCritterIds.has(n.id) ? critterTotal.get(n.id) : multiIrrigationPlantIds.has(n.id) ? plantTotal.get(n.id) : mergedTotal.get(n.id))
        : proc?.entityId === SAP_TREE_ID ? 1
        : pinnedValid ? pd.count // 用户钉死 → 恒显用户值；冲突/欠定时也不清空(否则一次过载冲突会永久抹掉钉死数，加消纳边也救不回)
        : solved != null ? (pd.count != null && Math.abs(solved - pd.count) < 1e-3 ? pd.count : solved) : undefined;
      const displayCount = heatSolvedTemperatureIds.has(n.id)
        ? heatSolvedTemperatureFlow.get(n.id)
        : c;
      const sapTreePatch = proc?.entityId === SAP_TREE_ID
        ? { sapTree: pd.sapTree ?? DEFAULT_SAP_TREE_CONFIG, pinned: true, recipeIds: [pd.processId] }
        : {};
      const heatSolvedPatch = heatSolvedTemperatureConfig.has(n.id)
        ? { temperatureChange: heatSolvedTemperatureConfig.get(n.id)! }
        : {};
      return { ...n, data: { ...withoutLegacyBuildingMode(pd), ...sapTreePatch, ...heatSolvedPatch, count: displayCount, ...(pd.pinned && !pinnedValid && proc?.entityId !== SAP_TREE_ID ? { pinned: false } : {}) } };
    }
    if (n.data.kind === 'material' && heatSolvedMaterialTemperature.has(n.id)) {
      const md = n.data as MaterialNodeData;
      const solvedTemperature = heatSolvedMaterialTemperature.get(n.id);
      const temperature = validTemperatureVariableRef(md.temperature)
        ? {
            ...md.temperature,
            valueC: solvedTemperature,
          }
        : {
            mode: 'solve' as const,
            valueC: solvedTemperature,
            heatSide: md.temperature?.heatSide ?? 'output',
            editedAt: md.temperature?.editedAt ?? 0,
          };
      return {
        ...n,
        data: {
          ...n.data,
          temperature,
        },
      };
    }
    if (n.data.kind === 'material') {
      const md = n.data as MaterialNodeData;
      if (md.temperature?.mode === 'variable' && Number.isFinite(md.temperature.valueC)) {
        const { valueC: _solvedValue, ...pendingTemperature } = md.temperature;
        return { ...n, data: { ...n.data, temperature: pendingTemperature } };
      }
      if (md.temperature?.mode === 'solve' && Number.isFinite(md.temperature.valueC)) {
        if ((md.temperature.editedAt ?? 0) > 0) {
          const { valueC: _solvedValue, ...pendingTemperature } = md.temperature;
          return { ...n, data: { ...n.data, temperature: pendingTemperature } };
        }
        return { ...n, data: { ...n.data, temperature: undefined } };
      }
    }
    return n;
  });

  // 无数量单位的逻辑转化以输入端为 100% 基准；Heat/Power 等跨量纲端口必须
  // 保留自身玩家单位，不能混入物质百分比。key = 过程|ratio basis。
  const normalizedInputTotalOf = new Map<string, number>();
  for (const pid of procIds) {
    const processNode = nodes.find((node) => node.id === pid);
    if (processNode?.data.kind === 'process' && (processNode.data as ProcessNodeData).testDriver) continue;
    const process = processNode?.data.kind === 'process'
      ? processById.get((processNode.data as ProcessNodeData).processId)
      : undefined;
    if (process?.unitLabel) continue;
    for (const edge of inputsOf.get(pid) ?? []) {
      if ((edge.data as { generatorTuneMaintenance?: boolean } | undefined)?.generatorTuneMaintenance) continue;
      const basis = normalizedRatioBasisForMaterial(materialIdOfNode(nodes, edge.source));
      if (!basis) continue;
      const key = `${pid}|${basis}`;
      normalizedInputTotalOf.set(key, (normalizedInputTotalOf.get(key) ?? 0) + (rateOf(edge).rate ?? 0));
    }
  }
  const newEdges = edges.map((e) => {
    // 待配(pending)连接边:保持红虚线、无速率标签、求解忽略,不参与重标。
    if ((e.data as { pending?: boolean })?.pending) return e;
    // 热账待求边:不参与物质流求解；若 Heat 方程能反推出数值，只更新显示标签。
    if ((e.data as { thermalPending?: boolean })?.thermalPending) {
      const solvedHeat = heatSolvedEdgeFlow.get(e.id);
      if (solvedHeat == null) return e;
      const signedHeat = heatSolvedEdgeSignedFlow.get(e.id);
      const procId = procIds.has(e.source) ? e.source : procIds.has(e.target) ? e.target : undefined;
      const heatNodeId = materialIdOfNode(nodes, e.source) === 'Heat' ? e.source
        : materialIdOfNode(nodes, e.target) === 'Heat' ? e.target
          : undefined;
      if (procId && heatNodeId && signedHeat != null && Math.abs(signedHeat) > EPS) {
        const processNode = nodes.find((node) => node.id === procId);
        const processId = processNode?.data.kind === 'process'
          ? (processNode.data as ProcessNodeData).processId
          : undefined;
        const declaredDirection = temperatureChangeProcessDirection(processId);
        if (declaredDirection === 'heating' || declaredDirection === 'cooling') {
          return {
            ...e,
            source: declaredDirection === 'heating' ? heatNodeId : procId,
            target: declaredDirection === 'heating' ? procId : heatNodeId,
            data: {
              ...(e.data as object),
              label: flowLabel('Heat', solvedHeat),
              thermalPending: true,
              thermalSide: declaredDirection === 'heating' ? '吸热' : '放热',
            },
          };
        }
        const absorbs = signedHeat < 0;
        return {
          ...e,
          source: absorbs ? heatNodeId : procId,
          target: absorbs ? procId : heatNodeId,
          data: {
            ...(e.data as object),
            label: flowLabel('Heat', solvedHeat),
            thermalPending: true,
            thermalSide: absorbs ? '吸热' : '放热',
          },
        };
      }
      return { ...e, data: { ...(e.data as object), label: flowLabel('Heat', solvedHeat), thermalPending: true } };
    }
    // 驱动边(material→material 隐式转化,如 拟蛾→拟种 死亡):桥接里是隐藏过程 `${edgeId}:driver`，
    //  回查它对目标的产率 → 标「短名 · X 个/周期」(目标=Seed/食物→个,否则 kg);带箭头、普通灰(不特殊着色)。
    //  nameOnly(如孵化屠宰/自然失活/食物腐烂):只标事件名、不标求解吞吐。
    const rawDrv = (e.data as { driver?: DriverEdgeDefinition })?.driver;
    const driverTargetNode = rawDrv
      ? nodes.find((node) => node.id === e.target && node.data.kind === 'material')
      : undefined;
    const driverTargetMaterialId = driverTargetNode
      ? (driverTargetNode.data as MaterialNodeData).materialId
      : undefined;
    const drv = rawDrv ? syncDriverDisplayDefinition(rawDrv, driverTargetMaterialId) : undefined;
    if (drv) {
      const base = drv.short ?? runtimeT('calculation', 'edge.legacyText.actions.driver', '驱动');
      const sourceNode = nodes.find((node) => node.id === e.source && node.data.kind === 'material');
      const sourceMaterialId = sourceNode ? (sourceNode.data as MaterialNodeData).materialId : undefined;
      const inferredSub = drv.naturalDrop || drv.hideRatio
        ? normalizedPortPercentage(drv.ratio)
        : sourceMaterialId && driverTargetMaterialId
        ? convRatioSub(sourceMaterialId, driverTargetMaterialId, drv.ratio)
        : normalizedPortPercentage(drv.ratio);
      const displayDriver = drv.sub ? drv : { ...drv, sub: inferredSub };
      if (drv.nameOnly) return { ...e, markerStart: undefined, markerEnd: 'oni-arrow', data: { ...(e.data as object), label: base, driver: displayDriver } };
      // 温度相变(有 icon):物质→物质、无周期概念 → **不显吞吐**；
      // 同单位转化用百分比（包含 1:1 的 100%），跨展示单位仍保留“目标单位/源单位”。
      if (drv.icon) {
        const sub = displayDriver.sub;
        // 强制相变:温度计图标下显红字「强制相变」(替代温度)以区别自然相变(自然=图标+温度);note 即 RateEdge 中间那行(升温红)。
        return { ...e, markerStart: undefined, markerEnd: 'oni-arrow', data: { ...(e.data as object), label: '', driver: { ...displayDriver, note: drv.forced ? runtimeT('calculation', 'edge.legacyText.actions.forcedPhaseChange', '强制相变') : drv.note, sub } } };
      }
      const label = base;
      if (!isAnchoredNode(e.source) && !isAnchoredNode(e.target)) {
        return { ...e, markerStart: undefined, markerEnd: 'oni-arrow', data: { ...(e.data as object), label: base, driver: displayDriver } };
      }
      return { ...e, markerStart: undefined, markerEnd: 'oni-arrow', data: { ...(e.data as object), label, driver: displayDriver } };
    }
    const { rate, continuous } = rateOf(e);
    if (rate == null) return e;
    if (!continuous) return { ...e, data: { ...(e.data as object), label: runtimeT('calculation', 'edge.legacyText.actions.phaseChange', '相变') } };
    const procEnd = procIds.has(e.target) ? e.target : procIds.has(e.source) ? e.source : undefined;
    if (procEnd) {
      const pn = nodes.find((n) => n.id === procEnd);
      const processData = pn?.data.kind === 'process' ? pn.data as ProcessNodeData : undefined;
      const pdef = processData ? processById.get(processData.processId) : undefined;
      const matEnd = procEnd === e.target ? e.source : e.target;
      const mid = materialIdOfNode(nodes, matEnd);
      if (processData?.testDriver && (e.data as Partial<TestPortEdgeData> | undefined)?.testPort) {
        return {
          ...e,
          data: {
            ...(e.data as object),
            label: flowLabel(mid, rate, ' · 每份驱动'),
            undetermined: false,
          },
        };
      }
      if ((e.data as { generatorTuneMaintenance?: boolean } | undefined)?.generatorTuneMaintenance) {
        const maintenance = linearResultForCanvasEdge(procEnd, matEnd, e);
        if (isAnchoredNode(procEnd) && maintenance?.determined) {
          return { ...e, data: { ...(e.data as object), label: flowLabel(mid, maintenance.value), undetermined: false } };
        }
        if (isAnchoredNode(procEnd) && maintenance) {
          return { ...e, data: { ...(e.data as object), label: fmtRange(maintenance.range, mid), undetermined: true } };
        }
        return { ...e, data: { ...(e.data as object), label: flowLabel(mid, rate, '·台'), undetermined: false } };
      }
      // 有明确规模单位的过程统一显示“每一单位过程”的真实端口流量。
      // 台、座、只、株、棵、人、个及服务人次均由过程定义直接驱动，不再维护实体白名单。
      const coefficientLabel = processPortCoefficientLabel(mid, rate, pdef);
      if (coefficientLabel && !mergedProcIds.has(procEnd)) {
        return { ...e, data: { ...(e.data as object), label: coefficientLabel, undetermined: false } };
      }
      if (pdef?.kind === 'transition' && !mergedProcIds.has(procEnd)) {
        let label = '';
        if (mid === 'Heat') {
          const actualMaterialFlow = counts.get(procEnd);
          const hasActualMaterialFlow = actualMaterialFlow != null && actualMaterialFlow > EPS;
          const solvedHeat = heatSolvedEdgeFlow.get(e.id);
          const linearHeat = linearResultForCanvasEdge(procEnd, matEnd, e);
          const actualHeat = linearHeat?.determined && Math.abs(linearHeat.value) > EPS ? linearHeat.value
            : hasActualMaterialFlow ? solvedHeat ?? edgeFlowValue(e, procEnd, matEnd)
              : undefined;
          const intensity = solvedHeat != null
            ? hasActualMaterialFlow ? solvedHeat / actualMaterialFlow : solvedHeat
            : rate;
          label = fmtThermalPortLabel(intensity, actualHeat);
        } else {
          const basis = normalizedRatioBasisForMaterial(mid);
          const inputTotal = basis ? normalizedInputTotalOf.get(`${procEnd}|${basis}`) : undefined;
          label = inputTotal && inputTotal > EPS ? normalizedPortPercentage(rate, inputTotal) : '';
        }
        return { ...e, data: { ...(e.data as object), label, undetermined: false } };
      }
      if (isTemperatureChangeProcessId(pdef?.id) && mid === 'Heat' && !mergedProcIds.has(procEnd)) {
        const solvedHeat = heatSolvedEdgeFlow.get(e.id);
        const linearHeat = linearResultForCanvasEdge(procEnd, matEnd, e);
        const actualMaterialFlow = counts.get(procEnd);
        const hasActualMaterialFlow = actualMaterialFlow != null && actualMaterialFlow > EPS;
        const actualHeat = linearHeat?.determined && Math.abs(linearHeat.value) > EPS ? linearHeat.value
          : hasActualMaterialFlow ? solvedHeat ?? edgeFlowValue(e, procEnd, matEnd)
            : undefined;
        const intensity = solvedHeat != null
          ? hasActualMaterialFlow ? solvedHeat / actualMaterialFlow : solvedHeat
          : rate;
        return { ...e, data: { ...(e.data as object), label: fmtThermalPortLabel(intensity, actualHeat), undetermined: false } };
      }
    }
    // 温度变化、相变、蛋转换等没有“台/只/株”规模概念的逻辑过程，
    // 即使外部流量已经求解，也始终保持稳定的转化百分比，不在百分比与总流量间跳变。
    if (procEnd) {
      const processNode = nodes.find((node) => node.id === procEnd);
      const process = processNode?.data.kind === 'process'
        ? processById.get((processNode.data as ProcessNodeData).processId)
        : undefined;
      const materialNodeId = procEnd === e.target ? e.source : e.target;
      const materialId = materialIdOfNode(nodes, materialNodeId);
      const basis = normalizedRatioBasisForMaterial(materialId);
      if (!process?.unitLabel && basis) {
        const inputTotal = normalizedInputTotalOf.get(`${procEnd}|${basis}`);
        const label = inputTotal && inputTotal > EPS ? normalizedPortPercentage(rate, inputTotal) : '';
        return { ...e, data: { ...(e.data as object), label, undetermined: false } };
      }
    }
    // 合并节点的边:多配方拆分未定 → 占比无意义。用线性解逐边流量:确定→「X g/s」、欠定→虚线(空标签)
    if (procEnd && mergedProcIds.has(procEnd)) {
      const matEnd = procEnd === e.target ? e.source : e.target;
      const matEndMid = nodes.find((n) => n.id === matEnd && n.data.kind === 'material')?.data && (nodes.find((n) => n.id === matEnd)!.data as MaterialNodeData).materialId;
      if (!isAnchoredNode(procEnd)) {
        const pdef = nodes.find((n) => n.id === procEnd)?.data.kind === 'process'
          ? processById.get((nodes.find((n) => n.id === procEnd)!.data as ProcessNodeData).processId)
          : undefined;
        const label = processPortCoefficientLabel(matEndMid || undefined, rate, pdef) ?? '';
        return { ...e, data: { ...(e.data as object), label, undetermined: false } };
      }
      const le = linearResultForCanvasEdge(procEnd, matEnd, e);
      if (le?.determined) return { ...e, data: { ...(e.data as object), label: flowLabel(matEndMid || undefined, le.value), undetermined: false } };
      return { ...e, data: { ...(e.data as object), label: fmtRange(le?.range, matEndMid || undefined), undetermined: true } };
    }
    // 无数量单位的逻辑转化：普通物质按输入基准显示百分比；跨量纲端口保留自身单位。
    const matEnd = procEnd === e.target ? e.source : e.target;
    const mid = materialIdOfNode(nodes, matEnd);
    const basis = normalizedRatioBasisForMaterial(mid);
    if (!basis) {
      return { ...e, data: { ...(e.data as object), label: flowLabel(mid, rate), undetermined: false } };
    }
    const inputTotal = procEnd ? normalizedInputTotalOf.get(`${procEnd}|${basis}`) : undefined;
    const label = inputTotal && inputTotal > EPS ? normalizedPortPercentage(rate, inputTotal) : '';
    return { ...e, data: { ...(e.data as object), label, undetermined: false } };
  });

  // 第一次先从 Heat 平衡得到精确温度，再按完整焓路径重建相变产物端口；
  // 第二次只重跑物料平衡与显示回填，避免“温度已跨相变但端口仍是原物质”。
  if (inversePass === 0 && derivedInverseSolutions.size > 0) {
    let phaseGraph = { nodes: sourceNodes, edges: sourceEdges };
    for (const [procId, solution] of derivedInverseSolutions) {
      const updated = updateGraphContainingNode(
        phaseGraph.nodes,
        phaseGraph.edges,
        procId,
        ({ nodes: graphNodes, edges: graphEdges }) => {
          const procNode = graphNodes.find((node) => node.id === procId);
          if (!procNode || procNode.data.kind !== 'process') return { nodes: graphNodes, edges: graphEdges };
          return reconcilePorts(
            graphNodes,
            graphEdges,
            procNode,
            desiredTemperatureChangePorts(solution.config),
            { temperatureChange: solution.config },
          );
        },
        true,
      );
      phaseGraph = updated.graph;
    }
    const phaseSynced = syncFoldVisualEdges(phaseGraph.nodes, phaseGraph.edges);
    return solveGraphPass(
      phaseSynced.nodes,
      phaseSynced.edges,
      derivedInverseSolutions,
      inversePass + 1,
      options,
      pendingGraphForCurrentPass(),
      runtime,
      componentEvents,
      // 反推会重建热学端口，旧 Heat 节点上的反馈需求必须重新派生。
      undefined,
    );
  }

  const directionConflictNodeIds: string[] = [];
  const directionConflictMessages: string[] = [];
  for (const node of newNodes) {
    if (node.data.kind !== 'process') continue;
    const processData = node.data as ProcessNodeData;
    const expected = temperatureChangeProcessDirection(processData.processId);
    if (expected !== 'heating' && expected !== 'cooling') continue;
    const cfg = normalizeTemperatureChangeNodeConfig(processData.temperatureChange);
    if (cfg.heatMode === 'ignore') continue;
    const inputEdge = newEdges.find((edge) => edge.target === node.id
      && materialIdOfNode(newNodes, edge.source) === cfg.materialId);
    const outputEdge = newEdges.find((edge) => edge.source === node.id
      && materialIdOfNode(newNodes, edge.target) === cfg.materialId);
    if (!inputEdge || !outputEdge) continue;
    const fromC = materialStateTemperature(newNodes, newEdges, inputEdge.source, cfg.materialId);
    const toC = materialStateTemperature(newNodes, newEdges, outputEdge.target, cfg.materialId);
    if (fromC == null || toC == null || !temperatureChangeDirectionMismatch(processData.processId, fromC, toC)) continue;
    const directionName = expected === 'heating' ? '升温' : '降温';
    const relation = expected === 'heating' ? '不低于' : '不高于';
    const message = `${directionName}节点要求输出温度${relation}输入温度；当前为 ${Math.round(fromC * 100) / 100}°C → ${Math.round(toC * 100) / 100}°C。`;
    const affectedNodeIds = [node.id, inputEdge.source, outputEdge.target];
    directionConflictNodeIds.push(...affectedNodeIds);
    directionConflictMessages.push(message);
    diagnostics.push({
      id: `thermal.direction-mismatch:${node.id}`,
      code: 'thermal.direction-mismatch',
      source: 'thermal',
      severity: 'error',
      blocking: true,
      subjects: affectedNodeIds.map((nodeId, index) => ({
        nodeId,
        role: index === 0 ? 'cause' as const : 'affected' as const,
      })),
      evidence: [{
        kind: 'thermal-direction',
        processNodeId: node.id,
        expected,
        fromC,
        toC,
        message,
      }],
      remedies: [],
    });
  }
  if (directionConflictMessages.length) {
    conflict = {
      nodeIds: Array.from(new Set([...(conflict?.nodeIds ?? []), ...directionConflictNodeIds])),
      messages: [...(conflict?.messages ?? []), ...directionConflictMessages],
    };
  }

  for (const n of newNodes) {
    if (failedLinearMaterialIds.has(n.id)) continue;
    if (n.data.kind !== 'material') continue;
    const md = n.data as MaterialNodeData;
    if (md.materialId === 'Heat' || md.materialId === 'Power') continue;
    // A preserved hidden temperature must not produce phase-range warnings when
    // every adjacent thermal process explicitly ignores heat. The value remains
    // stored so it can be reused if another heat-enabled process is connected.
    if (!materialHasThermalTemperatureContext(newNodes, newEdges, n.id)) continue;
    const tempC = materialStateTemperature(newNodes, newEdges, n.id, md.materialId);
    if (tempC == null || !Number.isFinite(tempC)) continue;
    const range = materialTemperatureRangeC(md.materialId);
    const lowBad = range.minC != null && tempC < range.minC - 1e-6;
    const highBad = range.maxC != null && tempC > range.maxC + 1e-6;
    if (!lowBad && !highBad) continue;
    const side = lowBad ? '低于凝固/冷凝点' : '高于熔融/汽化点';
    const limit = lowBad ? range.minC : range.maxC;
    const message = `${nameOf(md.materialId)} ${Math.round(tempC * 100) / 100}°C ${side} ${Math.round((limit ?? 0) * 100) / 100}°C；仍按“${nameOf(md.materialId)}”状态计算，如需改变物质形态请使用显式相变节点。`;
    diagnostics.push({
      id: `thermal.invalid-state:${n.id}`,
      code: 'thermal.invalid-state',
      source: 'thermal',
      severity: 'warning',
      blocking: false,
      subjects: [{ nodeId: n.id, role: 'cause' }],
      evidence: [{
        kind: 'thermal',
        materialNodeId: n.id,
        temperatureC: tempC,
        ...(range.minC != null ? { minC: range.minC } : {}),
        ...(range.maxC != null ? { maxC: range.maxC } : {}),
        message,
      }],
      remedies: [],
    });
  }
  const inverseTemperatureErrorNodeIds: string[] = [];
  const inverseTemperatureErrorMessages: string[] = [];
  for (const procId of heatSolvedTemperatureIds) {
    if (failedLinearDriverIds.has(procId)) continue;
    if (heatSolvedTemperatureConfig.has(procId)) continue;
    const procNode = newNodes.find((node) => node.id === procId);
    if (!procNode || procNode.data.kind !== 'process') continue;
    const cfg = normalizeTemperatureChangeNodeConfig((procNode.data as ProcessNodeData).temperatureChange);
    const side = cfg.fromCMode === 'fromHeat' ? '输入' : '输出';
    inverseTemperatureErrorNodeIds.push(procId);
    const solveError = inverseTemperatureSolveErrors.get(procId);
    inverseTemperatureErrorMessages.push(
      solveError
        ? `温度变化${solveError}`
        : !heatSolvedTemperatureFlow.has(procId)
          ? '温度变化流量数据还待求，无法反推温度'
        : `温度变化缺少可用热量，无法反推${side}温度`,
    );
  }
  if (inverseTemperatureErrorMessages.length) {
    conflict = {
      nodeIds: Array.from(new Set([...(conflict?.nodeIds ?? []), ...inverseTemperatureErrorNodeIds])),
      messages: [...(conflict?.messages ?? []), ...inverseTemperatureErrorMessages],
    };
  }

  const transitionInverseErrorNodeIds: string[] = [];
  const transitionInverseErrorMessages: string[] = [];
  for (const [procId, message] of inverseTemperatureSolveErrors) {
    if (failedLinearDriverIds.has(procId)) continue;
    if (heatSolvedTemperatureIds.has(procId)) continue;
    transitionInverseErrorNodeIds.push(procId);
    transitionInverseErrorMessages.push(message);
  }
  if (transitionInverseErrorMessages.length) {
    conflict = {
      nodeIds: Array.from(new Set([...(conflict?.nodeIds ?? []), ...transitionInverseErrorNodeIds])),
      messages: [...(conflict?.messages ?? []), ...transitionInverseErrorMessages],
    };
  }

  const pendingTemperatureFlowNodeIds = Array.from(new Set([
    ...inverseTemperatureErrorNodeIds.filter((procId) => (
      inverseTemperatureErrorMessages[inverseTemperatureErrorNodeIds.indexOf(procId)]?.includes('流量数据还待求')
    )),
    ...transitionInverseErrorNodeIds.filter((procId) => inverseTemperatureSolveErrors.get(procId)?.includes('流量数据还待求')),
  ]));
  if (pendingTemperatureFlowNodeIds.length) {
    diagnostics = [
      ...pendingTemperatureFlowNodeIds.map((processNodeId): AppDiagnostic => ({
        id: `thermal-flow-pending:${processNodeId}`,
        code: 'thermal.flow-pending',
        source: 'thermal',
        severity: 'error',
        blocking: true,
        subjects: [{ nodeId: processNodeId, role: 'affected' }],
        evidence: [{ kind: 'thermal-flow-pending', processNodeId }],
        remedies: [],
      })),
      ...diagnostics,
    ];
  }

  // 欠定(解不唯一,nullspace>0):台数没被唯一定下的过程 + 流量没被定下的物质 → UI 标琥珀(配合冲突=红、确定中间值=紫)。
  const undetermined: string[] = [];
  const nodeReasons: Record<string, IndeterminateReason> = {};
  const markIndeterminate = (nodeId: string, reason?: IndeterminateReason) => {
    nodeReasons[nodeId] = mergeIndeterminateReasons([
      nodeReasons[nodeId], reason ?? 'multiple-solutions',
    ])!;
  };
  if (lin.status === 'underdetermined') {
    const pSet = new Set(nodes.filter((n) => n.data.kind === 'process').map((n) => n.id));
    const mSet = new Set(nodes.filter((n) => n.data.kind === 'material').map((n) => n.id));
    const u = new Set<string>();
    for (const s of lin.scales) if (!s.determined && pSet.has(s.driver) && isAnchoredNode(s.driver)) {
      u.add(s.driver);
      markIndeterminate(s.driver, s.indeterminateReason);
    }
    for (const e of lin.edges) {
      const unknownFlow = !e.determined || (e.materialFlow && (!e.materialFlow.input.determined || !e.materialFlow.output.determined));
      if (unknownFlow && mSet.has(e.material) && isAnchoredNode(e.material)) {
        u.add(e.material);
        markIndeterminate(e.material, mergeIndeterminateReasons([
          !e.determined ? e.indeterminateReason : undefined,
          e.materialFlow?.input.indeterminateReason,
          e.materialFlow?.output.indeterminateReason,
        ]));
      }
    }
    for (const material of unverifiedMaterialIds) {
      if (!mSet.has(material) || !isAnchoredNode(material)) continue;
      u.add(material);
      markIndeterminate(material, 'verification-incomplete');
    }
    for (const material of fallbackAmbiguousBoundaries) {
      if (mSet.has(material) && isAnchoredNode(material)) {
        u.add(material);
        markIndeterminate(material);
      }
    }
    undetermined.push(...u);
  }

  // 解释侧车必须保留求解器的实际 scale，而不是从节点展示 count 反推。
  // 尤其 cap 模式下 count 是建造容量，实际运行 scale 往往更小；多配方也需要逐配方求和。
  const scalesByDriver = new Map<string, typeof lin.scales>();
  for (const scale of lin.scales) {
    const rows = scalesByDriver.get(scale.driver) ?? [];
    rows.push(scale);
    scalesByDriver.set(scale.driver, rows);
  }
  const traceProcesses: SolverTrace['processes'] = {};
  for (const node of procNodes) {
    const recipeScales = scalesByDriver.get(node.id) ?? [];
    const anchored = isAnchoredNode(node.id);
    const hasSolvedScale = lin.status !== 'conflict' && anchored && recipeScales.length > 0
      && !unverifiedDriverIds.has(node.id);
    const indeterminateReason = anchored ? mergeIndeterminateReasons(recipeScales.map((row) => row.indeterminateReason)) : undefined;
    traceProcesses[node.id] = {
      ...(hasSolvedScale ? { actualScale: recipeScales.reduce((sum, row) => sum + row.value, 0) } : {}),
      determined: hasSolvedScale && recipeScales.every((row) => row.determined),
      ...(indeterminateReason ? { indeterminateReason } : {}),
      recipes: hasSolvedScale
        ? recipeScales.map((row) => ({ key: row.recipe, value: row.value, determined: row.determined,
            ...(row.indeterminateReason ? { indeterminateReason: row.indeterminateReason } : {}) }))
        : [],
    };
    const ignoredFlows = new Map<string, IgnoredProcessPort & { net: number; known: boolean }>();
    for (const row of ignoredPortRates ?? []) {
      if (row.processNodeId !== node.id) continue;
      const reportingScales = [...recipeScales, ...(scalesByDriver.get(generatorTuneMaintenanceDriverId(node.id)) ?? [])];
      const scale = lin.status !== 'conflict' && anchored && !unverifiedDriverIds.has(node.id)
        ? reportingScales.find((entry) => entry.recipe === row.recipeId)
        : undefined;
      const key = processPortKey(row.port);
      const current = ignoredFlows.get(key) ?? { ...row.port, net: 0, known: true };
      current.known &&= !!scale?.determined;
      current.net += row.rate * (scale?.value ?? 0);
      ignoredFlows.set(key, current);
    }
    if (ignoredFlows.size) traceProcesses[node.id].ignoredFlows = [...ignoredFlows.values()]
      .filter((entry) => entry.known && Number.isFinite(entry.net))
      .map(({ known: _known, ...entry }) => entry);
  }

  const traceEdges: SolverTrace['edges'] = {};
  for (const edge of edges) {
    const processId = procIds.has(edge.source) ? edge.source : procIds.has(edge.target) ? edge.target : undefined;
    const materialNodeId = processId === edge.source ? edge.target : processId === edge.target ? edge.source : undefined;
    if (!processId || !materialNodeId) continue;
    const edgeData = edge.data as { thermalPending?: boolean; generatorTuneMaintenance?: boolean } | undefined;
    const solvedHeat = heatSolvedEdgeFlow.get(edge.id);
    if (solvedHeat != null) {
      traceEdges[edge.id] = { value: solvedHeat, determined: true, basis: 'thermal-solved' };
      continue;
    }
    if (edgeData?.thermalPending) {
      traceEdges[edge.id] = { determined: false, basis: 'thermal-solved' };
      continue;
    }
    if (edgeData?.generatorTuneMaintenance) {
      const fixedMaintenance = linEdge.get(`${generatorTuneMaintenanceDriverId(processId)}|${materialNodeId}`);
      const maintenance = fixedMaintenance ?? linearResultForCanvasEdge(processId, materialNodeId, edge);
      traceEdges[edge.id] = {
        ...(maintenance && maintenance.indeterminateReason !== 'verification-incomplete' ? { value: maintenance.value } : {}),
        determined: !!maintenance?.determined,
        ...(maintenance?.indeterminateReason ? { indeterminateReason: maintenance.indeterminateReason } : {}),
        ...(maintenance?.range ? { range: maintenance.range } : {}),
        basis: fixedMaintenance ? 'fixed-maintenance' : mergedProcIds.has(processId) ? 'recipe-sum' : 'single-recipe',
      };
      continue;
    }
    if (mergedProcIds.has(processId)) {
      const aggregate = linearResultForCanvasEdge(processId, materialNodeId, edge);
      traceEdges[edge.id] = {
        ...(aggregate && aggregate.indeterminateReason !== 'verification-incomplete' ? { value: aggregate.value } : {}),
        determined: !!aggregate?.determined,
        ...(aggregate?.indeterminateReason ? { indeterminateReason: aggregate.indeterminateReason } : {}),
        ...(aggregate?.range ? { range: aggregate.range } : {}),
        basis: 'recipe-sum',
      };
      continue;
    }
    const processTrace = traceProcesses[processId];
    const rate = rateOf(edge).rate;
    const scale = scalesByDriver.get(processId)?.[0];
    const knownZero = isAnchoredNode(processId) && rate === 0;
    const range = isAnchoredNode(processId) && scale?.range && rate != null && rate !== 0 ? {
      min: Math.max(0, scale.range.min * Math.abs(rate)),
      max: scale.range.max * Math.abs(rate),
    } : undefined;
    traceEdges[edge.id] = {
      ...(knownZero ? { value: 0 }
        : processTrace?.actualScale != null && rate != null ? { value: processTrace.actualScale * rate } : {}),
      determined: knownZero || (!!processTrace?.determined && rate != null),
      ...(!knownZero && processTrace?.indeterminateReason ? { indeterminateReason: processTrace.indeterminateReason } : {}),
      ...(range ? { range } : {}),
      basis: 'single-recipe',
    };
  }
  const solveTrace: SolverTrace = {
    status: lin.status,
    ...(lin.verification ? { verification: lin.verification } : {}),
    materialSurplusBalances,
    materialSurplusIssues: materialSurplusIssues.filter((issue) => matIds.has(issue.material)),
    ...(Object.keys(nodeReasons).length > 0 ? { nodeReasons } : {}),
    processes: traceProcesses,
    edges: traceEdges,
  };
  solveTrace.ignoredDriverFlows = (ignoredDriverPortRates ?? []).flatMap((row) => {
    const scale = scalesByDriver.get(row.driverId)?.find((entry) => entry.recipe === row.driverId);
    if (lin.status === 'conflict' || !scale?.determined || unverifiedDriverIds.has(row.driverId)
      || !row.anchorNodeIds.some(isAnchoredNode)) return [];
    return [{ ...row.port, edgeIds: row.edgeIds, net: row.rate * scale.value }];
  });
  const rehydrated = rehydrateFoldSubgraphs(sourceNodes, sourceEdges, newNodes, newEdges);
  const synced = syncFoldVisualEdges(
    rehydrated.nodes,
    rehydrated.edges,
    new Map(balance.map((entry) => [entry.nodeId, entry.net] as const)),
  );
  return { nodes: synced.nodes, edges: synced.edges, balance, poolBalance, poolPorts, solveTrace, conflict, diagnostics, undetermined, solveIncomplete: null };
}
