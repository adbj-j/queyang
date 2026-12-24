import { temperatureLabel } from '../units/temperature';
import { presentQuantityText } from '../units/presentation';
import { useUnitPreferences } from '../units/useUnitPreferences';
import { materialSettlementContext } from '../utils/materialSettlementContext';
import { Fragment, useEffect, useId, useMemo, useRef, useState, type ReactNode } from 'react';
import { useTranslation } from 'react-i18next';
import { findNodeDeep, useStore, type AppNode } from '../store';
import { DEFAULT_BIONIC_CONFIG, defaultCritterConfigForProcess, defaultCritterPortsForProcess, processesProducing, processesConsuming, groupByEntity, processById, driverTransformsConsuming, driverTransformsProducing, driverTransformOutputs, eggConversionsOf, isEggConversion, type DriverTransform, type Process } from '../data/processes';
import { nameOf, iconUrl, isPlantGrowthMaterial } from '../data/database';
import { flowDisplayValue, flowLabel, flowUnitLabel, flowUnitWord } from '../units/flowPresentation';
import { flowSourceDisplayValue } from '../units/flowPresentation';
import { formatStockCycles, materialStockRunway, stockRunwayUnitKind } from '../utils/materialStockRunway';
import {
  carnivorePlantPreyForMaterial,
  MIMIKA_PLANT_ID,
  operationalPlantConfig,
  plantCalculationRecord,
  plantPorts,
} from '../data/plantModel';
import { DEFAULT_SAP_TREE_CONFIG, SAP_TREE_ID } from '../data/sapTreeModel';
import { ConversionCard, type IOPort } from './ConversionCard';
import { DetailPanel } from './detail/DetailPanel';
import { hideOnErr } from './detail/chrome';
import { CalculationDisclosure, Callout, DraftNumberUnitField, MetricRows, OneCardSettingRow, Seg, SelectSettingRow, TextField, TwoCardSettingRow } from './detail/primitives';
import { SquareCardGrid, SquareOptionCard } from './detail/SquareOptionCard';
import { MaterialSettlementIcon } from './detail/MaterialSettlementIcon';
import type { FoldNodeData, MaterialExternalPort, MaterialSettlement, MaterialNodeData, MaterialTemperatureConfig, MaterialTransport, PlantConfig } from '../types';
import { canTemperatureChangeMaterial, defaultTransitionTemperatureC, materialTemperatureRangeC, materialTemperatureRangeLabel, TEMPERATURE_COOLING, TEMPERATURE_HEATING, transitionForProcessId } from '../data/heatModel';
import type { DisplayedMaterialTemperatureInfo } from '../utils/temperatureSource';
import { materialTemperaturePresentation } from '../utils/materialTemperaturePresentation';
import { materialSettlement, supportsMaterialSurplusPolicy } from '../utils/materialSurplusPolicy';
import { materialQuantityPresentation, type MaterialQuantityPresentation } from '../utils/materialQuantityPresentation';
import { materialQuantityInput } from '../utils/materialQuantityInput';
import { MAX_TEMPERATURE_VARIABLE_NAME_CODE_POINTS, normalizeTemperatureVariableName, temperatureVariablesOf, type TemperatureVariableSummary } from '../temperatureVariables';
import { logisticsPortIcon, transportPhaseOfMaterial, type TransportPhase } from './logisticsIcons';
import { DEFAULT_LOGISTICS_PRIORITY, LOGISTICS_CHANNELS, logisticsChannelMeta, normalizeLogisticsChannel } from '../logisticsChannels';
import { normalizeTransportData } from '../transportGraph';
import { RecipePicker } from './recipe/RecipePicker';
import { recipePickerPresentationOf, type RecipePickerPresentation } from '../data/recipePickerPresentation';
import { ALGAE_HABITAT_ID, DEFAULT_ALGAE_HABITAT_CONFIG } from '../data/algaeHabitatModel';
import { effectiveManualRecipePorts } from '../data/manualFabricatorModel';
import type { UserSystemPublicPort, UserSystemTemplate } from '../data/userSystemTemplates';
import {
  SYSTEM_TEMPLATES,
  localizedBuiltinSystemName,
  matchesSystemPublicPort,
  type SystemPublicPort,
  type SystemTemplate,
} from '../data/systemTemplates';
import {
  effectiveItemMaterialBinding,
  isMultiPrimaryElementItem,
  itemPrimaryElementIds,
} from '../data/itemPhaseModel';
import { itemMaterialDisplayName, materialNodeDisplayName } from '../data/itemMaterialDisplay';
import {
  materialCapabilityPortMatchesItemMaterial,
  materialPlacementIntents,
  type MaterialPlacementIntent,
} from '../calculation/capabilities/materialCapabilities';
import {
  capabilityCandidateOperation,
  driverTransformCandidateTitle,
  driverTransformCandidateOperation,
  driverTransformWarningLabel,
  entityInputCandidateOperation,
  groupMaterialCandidatesByOperation,
  isFacilityCapabilityShadowedByCatalogProcess,
  materialCandidateCatalogName,
  materialCandidateEntityTitle,
  materialCandidateRecipeTitle,
  materialCapabilityActionLabel,
  splitEntityGroupByCandidateOperation,
  transitionCandidateOperation,
  transitionCandidateTileName,
  type MaterialCandidateEntityGroup,
  type MaterialCandidateOperation,
} from './materialCandidateGrouping';
import { useLocalPlacementViewport } from './useLocalPlacementViewport';
import type { SupportedLocale } from '../i18n';
import { localizedLogisticsChannel } from '../i18n/logistics';
import { foldGraphAtPath } from './foldGraphContext';
import {
  defaultLogisticsChannelForRole,
  logisticsChannelUsageOf,
  type LogisticsChannelUsage,
} from './logisticsChannelSelection';

// 物质面板 = 三栏：
//  · 物质结算与运输各自独立：固定输入/输出/断点描述本地边界；送入/取出描述虚拟池连接。
//  · 输入 · 产它的(白口/rose)：产/供它的实体卡。
//  · 输出 · 耗它的(绿口/emerald)：耗/需它的实体卡。
const IO_INPUT = '/oni-icons/boundary/input.png';
const IO_OUTPUT = '/oni-icons/boundary/output.png';
type BKind = 'none' | 'in' | 'out' | 'balance';

function findNodeAtFoldPath(nodes: readonly AppNode[], groupPath: readonly string[], nodeId: string): AppNode | undefined {
  if (groupPath.length === 0) return findNodeDeep(nodes as AppNode[], nodeId);
  let scopedNodes = nodes;
  for (const groupId of groupPath) {
    const group = scopedNodes.find((node) => node.id === groupId && node.data.kind === 'group');
    if (!group || group.data.kind !== 'group') return undefined;
    scopedNodes = (group.data as FoldNodeData).subgraph.nodes as AppNode[];
  }
  return scopedNodes.find((node) => node.id === nodeId);
}

type Candidate = {
  key: string; name: string; icon: string; entityIcon: string; badge?: string; side: 'source' | 'dest';
  operation?: MaterialCandidateOperation;
  tileName?: string;
  tileSubLabel?: string;
  entitySubLabel?: string;
  tileBadgeIcon?: { main: string; badge: string; position: 'top-left' | 'top-right' };
  recipePresentation?: RecipePickerPresentation;
  recipes?: {
    id: string;
    name: string;
    power?: number;
    powerGenerated?: number;
    inputs: IOPort[];
    outputs: IOPort[];
    groupId?: string;
    searchText?: string;
    entityIcon?: string;
    onSelect?: () => void;
  }[];
  single?: {
    inputs: IOPort[];
    outputs: IOPort[];
    onAdd: () => void;
    actionHint?: string;
    closeAfterAdd?: boolean;
    inlineContent?: ReactNode;
    secondary?: { label: string; title: string; onClick: () => void };
  };
};

type MaterialDetailDriverApi = Pick<ReturnType<typeof useStore.getState>,
  'setCritterConfig' | 'setPlantConfig' | 'setSapTreeConfig' | 'setBionicConfig' | 'setAlgaeHabitatConfig' | 'addRecipeToProcess'>;

export type MaterialSystemCandidate =
  | {
      source: 'builtin';
      template: SystemTemplate;
      port: SystemPublicPort;
      publicPortIndex: number;
      matchingPortIndex: number;
      matchingPortCount: number;
    }
  | {
      source: 'user';
      template: UserSystemTemplate;
      port: UserSystemPublicPort;
      matchingPortIndex: number;
      matchingPortCount: number;
    };

/**
 * 物质候选的最小操作单位是“一个公开端口”，而不是整张系统模板。
 * 同系统即使公开了多个同物质、同方向端口，也必须保留每个边界的
 * 身份与温度，让点击行为可重现，不依赖 Array.find 的顺序。
 */
export function materialSystemPortCandidates(
  builtinTemplates: readonly SystemTemplate[],
  userTemplates: readonly UserSystemTemplate[],
  materialId: string,
  itemMaterial: MaterialNodeData['itemMaterial'],
  direction: 'input' | 'output',
): MaterialSystemCandidate[] {
  const candidates: MaterialSystemCandidate[] = [];
  for (const template of builtinTemplates) {
    const matches = template.publicPorts.flatMap((port, publicPortIndex) => (
      matchesSystemPublicPort(port, materialId, itemMaterial, direction)
        ? [{ port, publicPortIndex }]
        : []
    ));
    matches.forEach(({ port, publicPortIndex }, matchingPortIndex) => candidates.push({
      source: 'builtin',
      template,
      port,
      publicPortIndex,
      matchingPortIndex,
      matchingPortCount: matches.length,
    }));
  }
  for (const template of userTemplates) {
    const matches = template.publicPorts.filter((port) => (
      matchesSystemPublicPort(port, materialId, itemMaterial, direction)
    ));
    matches.forEach((port, matchingPortIndex) => candidates.push({
      source: 'user',
      template,
      port,
      matchingPortIndex,
      matchingPortCount: matches.length,
    }));
  }
  return candidates;
}

type CapabilityIntentGroup = Readonly<{
  key: string;
  capabilityId: string;
  entityId: string;
  entityName: string;
  label: string;
  intents: readonly MaterialPlacementIntent[];
}>;

function groupCapabilityIntents(intents: readonly MaterialPlacementIntent[]): readonly CapabilityIntentGroup[] {
  const groups = new Map<string, MaterialPlacementIntent[]>();
  for (const intent of intents) {
    const key = `${intent.process.entityId}:${intent.capabilityId}:${intent.anchor.direction}`;
    const group = groups.get(key) ?? [];
    group.push(intent);
    groups.set(key, group);
  }
  return Object.freeze([...groups.entries()].map(([key, grouped]) => Object.freeze({
    key,
    capabilityId: grouped[0].capabilityId,
    entityId: grouped[0].process.entityId,
    entityName: grouped[0].process.entityName,
    label: grouped[0].label,
    intents: Object.freeze(grouped),
  })));
}

/**
 * MaterialDetail 不是在空白处放“待配置”实体：用户已经点明了一个物质端口。
 * 首次配置必须覆盖这个锚点，否则 addBareDriver 留下的 pending 红边既不能参与
 * 求解，也会让同一个实体从 MaterialDetail 与 Canvas 两条入口得到不同拓扑。
 */
export function materialDetailPlantConfig(proc: Process, materialId: string, side: 'source' | 'dest'): PlantConfig {
  const config = operationalPlantConfig(proc.entityId);

  // 拟芽有“直接产拟蛾”和“产拟种”两条互斥主产物路径。从拟蛾物质页进入时，
  // 首次配置必须选择 live，否则目录候选虽可见，锚点却会落成 0 流量 pending。
  if (proc.entityId === MIMIKA_PLANT_ID && side === 'source' && materialId === 'Butterfly') {
    config.mimikaOutput = 'live';
  }

  // 食肉植物的静态卡只有产物/环境流，实际端口必须先选活体猎物才存在。
  // 从猎物物质的“去处”进入时必须选中该猎物并复用锚点；从环境输入或产物进入时才用稳定默认值。
  const selectedPrey = side === 'dest'
    ? carnivorePlantPreyForMaterial(proc.entityId, materialId)
    : undefined;
  if (selectedPrey) config.prey = selectedPrey;

  // 多灌溉植物必须尊重用户点中的输入。例如从“浓盐水”添加管虫时，不能
  // 又按全局默认切回“污染浓盐水”，否则原锚点永远处于 pending。
  if (side === 'dest') {
    const irrigationOptions = plantPorts(proc.entityId, config).meta.irrigationOptions;
    if (irrigationOptions.includes(materialId)) config.irrigationEls = [materialId];
  }
  return config;
}

/** 生产 UI 与回归测试共用同一条 MaterialDetail 首次配置路径。 */
export function configureMaterialDetailDriver(
  api: MaterialDetailDriverApi,
  processNodeId: string,
  proc: Process,
  materialId: string,
  side: 'source' | 'dest',
): void {
  if (proc.kind === 'critter') {
    const config = defaultCritterConfigForProcess(proc);
    if (config) api.setCritterConfig(processNodeId, config);
  } else if (proc.entityId === SAP_TREE_ID) {
    api.setSapTreeConfig(processNodeId, DEFAULT_SAP_TREE_CONFIG);
  } else if (proc.kind === 'plant') {
    api.setPlantConfig(processNodeId, materialDetailPlantConfig(proc, materialId, side));
  } else if (proc.id === 'd:bionic') {
    api.setBionicConfig(processNodeId, DEFAULT_BIONIC_CONFIG);
  } else if (proc.entityId === ALGAE_HABITAT_ID) {
    api.setAlgaeHabitatConfig(processNodeId, {
      ...DEFAULT_ALGAE_HABITAT_CONFIG,
      ambientCO2: side === 'dest' && materialId === 'CarbonDioxide',
    });
  } else {
    api.addRecipeToProcess(processNodeId, proc.id);
  }
}

function ratioLabel(rate: number | undefined): string | undefined {
  if (rate == null || !Number.isFinite(rate) || Math.abs(rate - 1) < 1e-9) return undefined;
  return String(Math.round(rate * 1000) / 1000);
}

function transitionPort(port: { materialId: string; rate?: number }): IOPort {
  return { materialId: port.materialId, amountLabel: ratioLabel(port.rate) };
}

function DetailTile({ name, icon, tileSubLabel, tileBadgeIcon, active, badge, title, iconClass = 'h-12 w-12', disabled, inactive = false, onClick }: {
  name: string;
  icon: ReactNode;
  tileSubLabel?: string;
  tileBadgeIcon?: { main: string; badge: string; position: 'top-left' | 'top-right' };
  active?: boolean;
  badge?: string;
  title?: string;
  iconClass?: string;
  disabled?: boolean;
  inactive?: boolean;
  onClick: () => void;
}) {
  const cardIcon = tileBadgeIcon ? (
    <span className="flex h-14 w-14 items-center justify-center">
      <img src={tileBadgeIcon.main} alt=""
        className={`oni-icon h-12 w-12 shrink-0 object-contain ${active ? 'lit' : ''}`} onError={hideOnErr} />
      <img src={tileBadgeIcon.badge} alt=""
        className={`oni-icon pointer-events-none absolute top-2 h-6 w-6 object-contain ${active ? 'lit' : ''} ${tileBadgeIcon.position === 'top-left' ? 'left-2' : 'right-2'}`}
        onError={hideOnErr} />
    </span>
  ) : (
    <span className="flex h-14 w-14 shrink-0 flex-col items-center justify-center gap-0.5">
      {typeof icon === 'string' ? (
        <img src={icon} alt="" className={`oni-icon ${tileSubLabel ? 'h-9 w-9' : iconClass} shrink-0 object-contain ${active ? 'lit' : ''}`} onError={hideOnErr} />
      ) : (
        <span className={`oni-icon ${tileSubLabel ? 'h-9 w-9' : iconClass} shrink-0 ${active ? 'lit' : ''}`}>{icon}</span>
      )}
      {tileSubLabel && <span className={`text-[9px] font-black leading-none ${active ? 'text-accent' : 'text-ink-soft'}`}>{presentQuantityText(tileSubLabel)}</span>}
    </span>
  );
  return (
    <SquareOptionCard
      title={name}
      icon={inactive ? <span className="opacity-45">{cardIcon}</span> : cardIcon}
      badge={badge}
      selected={active}
      disabled={disabled}
      actionLabel={title ?? name}
      onActivate={onClick}
      titleClassName={`${active ? 'text-accent' : ''} ${inactive ? 'opacity-45' : ''}`}
      buttonProps={{ title }}
    />
  );
}

function TestMaterialNameField({ value, onCommit }: { value: string; onCommit: (value: string) => void }) {
  const { t } = useTranslation('detail');
  const [draft, setDraft] = useState(value);
  const cancelNextBlur = useRef(false);
  useEffect(() => setDraft(value), [value]);
  const commit = () => {
    if (cancelNextBlur.current) {
      cancelNextBlur.current = false;
      setDraft(value);
      return;
    }
    const normalized = draft.trim() || value;
    setDraft(normalized);
    if (normalized !== value) onCommit(normalized);
  };
  return (
    <TextField value={draft} maxLength={80} aria-label={t('material.testNameAria')}
      onChange={(event) => setDraft(event.currentTarget.value)}
      onBlur={commit}
      onKeyDown={(event) => {
        if (event.key === 'Enter') event.currentTarget.blur();
        if (event.key === 'Escape') {
          cancelNextBlur.current = true;
          setDraft(value);
          event.currentTarget.blur();
        }
      }}
      className="h-12 w-full px-3 text-center text-sm font-bold text-ink" />
  );
}

export function MaterialDetail({ nodeId, foldGroupPath = [], mobile = false, onClose }: {
  nodeId: string;
  foldGroupPath?: readonly string[];
  mobile?: boolean;
  onClose: () => void;
}) {
  useUnitPreferences();
  const { t, i18n } = useTranslation('detail');
  const { t: tInteraction } = useTranslation('interaction');
  const locale: SupportedLocale = i18n.resolvedLanguage === 'en' ? 'en' : 'zh-CN';
  const materialNodeData = useStore((s) => {
    const n = findNodeAtFoldPath(s.nodes, foldGroupPath, nodeId);
    return n && n.data.kind === 'material' ? n.data as MaterialNodeData : undefined;
  });
  const matId = materialNodeData?.materialId ?? null;
  const material = useStore((s) => (matId ? s.library.materials[matId] : undefined));
  const itemMaterial = materialNodeData?.itemMaterial;
  const setItemMaterial = useStore((s) => s.setItemMaterial);
  const setTestMaterialName = useStore((s) => s.setTestMaterialName);
  const addBareDriver = useStore((s) => s.addBareDriver);
  const addMaterialPlacementIntent = useStore((s) => s.addMaterialPlacementIntent);
  const addRecipeToProcess = useStore((s) => s.addRecipeToProcess);
  const setCritterConfig = useStore((s) => s.setCritterConfig);
  const setPlantConfig = useStore((s) => s.setPlantConfig);
  const setSapTreeConfig = useStore((s) => s.setSapTreeConfig);
  const setBionicConfig = useStore((s) => s.setBionicConfig);
  const setAlgaeHabitatConfig = useStore((s) => s.setAlgaeHabitatConfig);
  const addBuiltinSystemForMaterial = useStore((s) => s.addBuiltinSystemForMaterial);
  const addUserSystemForMaterial = useStore((s) => s.addUserSystemForMaterial);
  const userSystemTemplates = useStore((s) => s.userSystemTemplates);
  const addDriverEdge = useStore((s) => s.addDriverEdge);
  const setTemperatureChangeConfig = useStore((s) => s.setTemperatureChangeConfig);
  const addEggConversion = useStore((s) => s.addEggConversion);
  const setExternalPort = useStore((s) => s.setExternalPort);
  const setMaterialStockAmount = useStore((s) => s.setMaterialStockAmount);
  const setMaterialSettlement = useStore((s) => s.setMaterialSettlement);
  const setMaterialTransport = useStore((s) => s.setMaterialTransport);
  const setFoldMaterialBoundary = useStore((s) => s.setFoldMaterialBoundary);
  const setMaterialTemperature = useStore((s) => s.setMaterialTemperature);
  const setTemperatureVariableName = useStore((s) => s.setTemperatureVariableName);
  const solveDirty = useStore((s) => s.solveDirty);
  const quantityPending = useStore((s) => s.solveDirty || s.solveStatus === 'running' || s.solveIncomplete != null);
  const quantityBlocked = useStore((s) => s.conflict != null || s.undetermined.includes(nodeId));
  const balanceEntry = useStore((s) => s.balance.find((entry) => entry.nodeId === nodeId));
  const nodesForLogisticsChannels = useStore((s) => s.nodes);
  const edgesForTemperature = useStore((s) => s.edges);
  const settlementContext = materialSettlementContext(nodesForLogisticsChannels, edgesForTemperature);
  const settlementIntermediate = settlementContext.isIntermediate(nodeId);
  // Controls show the saved choice even when a one-sided stock temporarily
  // calculates as normal. Keep effective handling for quantities and results.
  const selectedSettlement = materialNodeData ? materialSettlement(materialNodeData) : 'normal';
  const effectiveSettlement = materialNodeData ? settlementContext.settlement(nodeId, materialNodeData) : 'normal';
  const effectivePort = materialNodeData ? settlementContext.externalPort(nodeId, materialNodeData) : undefined;
  // 旧 pool 只声明运输关系；不能再占用输入、输出或平衡断点的设置。
  const externalPort = effectivePort?.mode === 'pool' ? undefined : effectivePort;
  const quantity = materialQuantityPresentation({ port: externalPort, entry: balanceEntry,
    explicitPolicy: effectiveSettlement === 'all', pending: quantityPending, blocked: quantityBlocked });
  const transportConfig = materialNodeData ? normalizeTransportData(materialNodeData).transport : undefined;
  const foldPortDirection = materialNodeData?.foldPortDirection;
  const insideFold = foldGroupPath.length > 0;
  const temperatureGraph = foldGraphAtPath(nodesForLogisticsChannels, edgesForTemperature, foldGroupPath)
    ?? { nodes: nodesForLogisticsChannels, edges: edgesForTemperature, groupPath: [] };
  const logisticsChannelUsage = useMemo(() => logisticsChannelUsageOf(nodesForLogisticsChannels), [nodesForLogisticsChannels]);
  const temperatureVariables = useMemo(() => temperatureVariablesOf(nodesForLogisticsChannels), [nodesForLogisticsChannels]);
  const temperaturePresentation = useMemo(
    () => materialTemperaturePresentation(temperatureGraph.nodes, temperatureGraph.edges, nodeId, solveDirty),
    [nodeId, solveDirty, temperatureGraph.edges, temperatureGraph.nodes],
  );
  const temperatureValueC = temperaturePresentation.visible ? temperaturePresentation.valueC : undefined;
  const temperatureSource = temperaturePresentation.visible ? temperaturePresentation.source : undefined;
  const temperatureRelevant = temperaturePresentation.visible;
  const runPlacementAction = useLocalPlacementViewport(nodeId);
  const [open, setOpen] = useState<string | null>(null);
  const setSettlement = (port: MaterialExternalPort | null) => setExternalPort(nodeId, port,
    !!materialNodeData && supportsMaterialSurplusPolicy(materialNodeData));
  const setSystemInterfaceDirection = insideFold
    ? (direction: 'input' | 'output' | null) => setFoldMaterialBoundary(
        foldGroupPath,
        nodeId,
        direction ? { mode: 'interface', direction } : null,
      )
    : undefined;

  if (!matId) return null;
  if (materialNodeData?.testMaterial) {
    const testName = materialNodeDisplayName(materialNodeData);
    return (
      <DetailPanel name={testName} bodyClass="p-2.5" onClose={onClose}>
        <OneCardSettingRow label={t('material.name')} labelClassName="text-xs font-bold text-ink">
          <TestMaterialNameField value={testName} onCommit={(name) => setTestMaterialName(nodeId, name)} />
        </OneCardSettingRow>
        {setSystemInterfaceDirection && (
          <SystemInterfaceSection
            matId={matId}
            direction={foldPortDirection}
            onSet={setSystemInterfaceDirection}
          />
        )}
        <ExternalSection
          key={`${nodeId}:${matId}`}
          matId={matId}
          port={externalPort}
          settlement={selectedSettlement} settlementIntermediate={settlementIntermediate}
          nodeId={nodeId}
          pending={quantityPending}
          onSetSettlement={(mode) => setMaterialSettlement(nodeId, mode)}
          quantity={quantity}
          onSet={setSettlement}
          onFixedValueCommit={mobile ? onClose : undefined}
        />
        <CalculationDisclosure summary={t('material.testNotes')}>
          <p>{t('material.testNotesHint')}</p>
        </CalculationDisclosure>
      </DetailPanel>
    );
  }
  const displayName = itemMaterialDisplayName(matId, itemMaterial);
  const name = materialCandidateCatalogName(matId, displayName, locale);
  const effectiveItemMaterial = effectiveItemMaterialBinding(matId, itemMaterial);
  const multiPrimaryElement = isMultiPrimaryElementItem(matId);
  const phase = transportPhaseOfMaterial(matId, material?.category);
  const sourceProcs = processesProducing(matId).filter((process) => {
    if (!effectiveItemMaterial) return true;
    const producedBindings = process.outputs
      .filter((port) => port.materialId === matId && port.itemMaterial)
      .map((port) => port.itemMaterial!);
    return producedBindings.length === 0
      || producedBindings.some((binding) => binding.primaryElementId === effectiveItemMaterial.primaryElementId);
  });
  const destProcs = processesConsuming(matId).filter((p) => !isEggConversion(p.id));
  const sourceTransitions = sourceProcs.filter((p) => p.kind === 'transition');
  const destTransitions = destProcs.filter((p) => {
    if (p.kind !== 'transition') return false;
    const transition = transitionForProcessId(p.id);
    if (!transition?.itemSource || p.inputs[0]?.materialId !== matId) return true;
    return effectiveItemMaterial?.primaryElementId === transition.primaryElementId;
  });
  const sources = groupByEntity(sourceProcs.filter((p) => p.kind !== 'transition'));
  const dests = groupByEntity(destProcs.filter((p) => p.kind !== 'transition'));
  const capabilitySources = groupCapabilityIntents(
    materialPlacementIntents(matId, 'output')
      .filter((intent) => (
        materialCapabilityPortMatchesItemMaterial(intent.anchor, effectiveItemMaterial)
        && !isFacilityCapabilityShadowedByCatalogProcess(intent, sourceProcs)
      )),
  );
  const capabilityDests = groupCapabilityIntents(
    materialPlacementIntents(matId, 'input')
      .filter((intent) => (
        materialCapabilityPortMatchesItemMaterial(intent.anchor, effectiveItemMaterial)
        && !isFacilityCapabilityShadowedByCatalogProcess(intent, destProcs)
      )),
  );
  const capabilityById = new Map(
    [...capabilitySources, ...capabilityDests]
      .flatMap((group) => group.intents)
      .map((intent) => [intent.intentId, intent]),
  );
  const eggConvs = eggConversionsOf(matId);
  const driverDests = driverTransformsConsuming(matId);
  const driverSources = driverTransformsProducing(matId);

  // 点配方卡 → 带该配方/默认配置直接合法落子(不再落爆红回头配)。
  const addDriver = (recipeId: string, side: 'source' | 'dest') => {
    runPlacementAction(() => {
      const intent = capabilityById.get(recipeId);
      if (intent) {
        addMaterialPlacementIntent(nodeId, intent);
        return;
      }
      const newId = addBareDriver(nodeId, recipeId, side);
      const proc = processById.get(recipeId);
      if (newId && proc) {
        configureMaterialDetailDriver({ setCritterConfig, setPlantConfig, setSapTreeConfig, setBionicConfig, setAlgaeHabitatConfig, addRecipeToProcess }, newId, proc, matId, side);
      }
    });
  };

  // 折叠系统是黑盒配方：已有节点能力只扫描根画布普通驱动。
  const rootMaterial = useStore.getState().nodes.some((node) => node.id === nodeId && node.data.kind === 'material');
  const systemSources = rootMaterial
    ? materialSystemPortCandidates(SYSTEM_TEMPLATES, userSystemTemplates, matId, itemMaterial, 'output')
    : [];
  const systemDests = rootMaterial
    ? materialSystemPortCandidates(SYSTEM_TEMPLATES, userSystemTemplates, matId, itemMaterial, 'input')
    : [];

  const optionCand = (g: MaterialCandidateEntityGroup, side: 'source' | 'dest'): Candidate => {
    const recipePresentation = recipePickerPresentationOf(g.entityId);
    const entityIcon = g.recipes[0].iconSrc ?? `/oni-icons/${g.entityId}.png`;
    const operation = g.operation ?? entityInputCandidateOperation(g, side);
    const firstInput = g.recipes[0].inputs[0]?.materialId;
    const firstOutput = g.recipes[0].outputs[0]?.materialId;
    const tileBadgeIcon = g.kind === 'transition' && firstInput && firstOutput
      ? (side === 'source'
        ? { main: iconUrl(firstInput), badge: entityIcon, position: 'top-right' as const }
        : { main: iconUrl(firstOutput), badge: entityIcon, position: 'top-left' as const })
      : undefined;
    const displayName = g.kind === 'transition' && firstInput && firstOutput
      ? t(side === 'source' ? 'material.phaseChangeFrom' : 'material.phaseChangeTo', {
        material: materialCandidateCatalogName(
          side === 'source' ? firstInput : firstOutput,
          nameOf(side === 'source' ? firstInput : firstOutput),
          locale,
        ),
      })
      : materialCandidateEntityTitle(g.recipes[0], locale);
    const ports = (items: IOPort[]) => g.kind === 'transition'
      ? items.map((p) => ({ materialId: p.materialId }))
      : items;
    return {
      key: g.candidateKey, name: displayName, icon: entityIcon, entityIcon, side, tileBadgeIcon, recipePresentation,
      ...(operation ? { operation } : {}),
      badge: g.kind !== 'transition' && g.recipes.length > 1 ? `${g.recipes.length}` : undefined,
      recipes: g.recipes.map((r) => {
        const effective = r.kind === 'plant'
          ? plantCalculationRecord(r.entityId, materialDetailPlantConfig(r, matId, side)).ports
          : defaultCritterPortsForProcess(r) ?? effectiveManualRecipePorts(r);
        const inputs = ports(effective.inputs);
        const outputs = ports(effective.outputs);
        return {
          id: r.id,
          name: materialCandidateRecipeTitle(r, locale),
          power: r.powerConsumed,
          powerGenerated: r.powerGenerated,
          inputs,
          outputs,
          ...recipePresentation?.itemMeta?.(inputs),
        };
      }),
    };
  };
  const capabilityCand = (group: CapabilityIntentGroup, side: 'source' | 'dest'): Candidate => {
    const first = group.intents[0];
    const entityIcon = first.process.iconSrc ?? iconUrl(group.entityId);
    const entityTitle = materialCandidateEntityTitle(first.process, locale);
    const actionLabel = materialCapabilityActionLabel(first, locale);
    const ports = (items: readonly { materialId: string; rate?: number }[]): IOPort[] => (
      items.map((port) => ({ materialId: port.materialId, rate: port.rate }))
    );
    const base: Candidate = {
      key: `capability:${group.key}`,
      name: `${entityTitle} · ${actionLabel}`,
      tileName: entityTitle,
      tileSubLabel: actionLabel,
      icon: entityIcon,
      entityIcon,
      side,
      operation: capabilityCandidateOperation(first),
    };
    if (group.intents.length === 1) {
      return {
        ...base,
        single: {
          inputs: ports(first.inputs),
          outputs: ports(first.outputs),
          actionHint: t('material.capabilityHint', { label: actionLabel }),
          onAdd: () => runPlacementAction(() => {
            addMaterialPlacementIntent(nodeId, first);
          }),
        },
      };
    }
    return {
      ...base,
      badge: `${group.intents.length}`,
      recipePresentation: {
        searchable: group.intents.length > 8,
        searchPlaceholder: t('material.searchCapability', { entity: entityTitle, label: actionLabel }),
      },
      recipes: group.intents.map((intent) => ({
        id: intent.intentId,
        name: `${materialCandidateRecipeTitle(intent.process, locale)} · ${actionLabel}`,
        searchText: `${entityTitle} ${actionLabel}`,
        power: intent.process.powerConsumed,
        powerGenerated: intent.process.powerGenerated,
        inputs: ports(intent.inputs),
        outputs: ports(intent.outputs),
      })),
    };
  };
  const transitionCand = (proc: Process, side: 'source' | 'dest'): Candidate => {
    const firstInput = proc.inputs[0]?.materialId;
    const firstOutput = proc.outputs[0]?.materialId;
    const tileBadgeIcon = firstInput && firstOutput
      ? (side === 'source'
        ? { main: iconUrl(firstInput), badge: proc.iconSrc ?? iconUrl(proc.entityId), position: 'top-right' as const }
        : { main: iconUrl(firstOutput), badge: proc.iconSrc ?? iconUrl(proc.entityId), position: 'top-left' as const })
      : undefined;
    const tileMaterialId = side === 'source' ? firstInput : firstOutput;
    const tileMaterialName = tileMaterialId
      ? materialCandidateCatalogName(tileMaterialId, nameOf(tileMaterialId), locale)
      : materialCandidateEntityTitle(proc, locale);
    const tileName = transitionCandidateTileName(proc, side, tileMaterialName, locale);
    const transition = transitionForProcessId(proc.id);
    const entitySubLabel = !transition || transition.temp == null
      ? (locale === 'en' ? undefined : proc.note)
      : tInteraction(proc.id.startsWith('tf:') ? 'nodes.forcedTransitionAt' : 'nodes.transitionAt', {
        value: Math.round(defaultTransitionTemperatureC(proc.id) * 10) / 10,
      });
    return {
      key: proc.id,
      name: tileName,
      tileName,
      icon: proc.iconSrc ?? iconUrl(proc.entityId),
      entityIcon: proc.iconSrc ?? iconUrl(proc.entityId),
      entitySubLabel,
      tileBadgeIcon,
      side,
      operation: transitionCandidateOperation(proc),
      single: {
        inputs: proc.inputs.map(transitionPort),
        outputs: proc.outputs.map(transitionPort),
        onAdd: () => addDriver(proc.id, side),
      },
    };
  };
  const driverCand = (t: DriverTransform, side: 'source' | 'dest'): Candidate => {
    const operation = driverTransformCandidateOperation(t);
    const actionCardIcon = t.id.startsWith('dig:') ? operation.icon : undefined;
    const driverTitle = driverTransformCandidateTitle(t, locale);
    const sourceTitle = materialCandidateCatalogName(t.source, nameOf(t.source), locale);
    const warningLabel = driverTransformWarningLabel(t, locale);
    return {
      // 一般列表卡保留源物质以便辨认；挖掘是统一动作入口，改用游戏内铲子图标。
      key: t.id,
      name: driverTitle,
      icon: actionCardIcon ?? iconUrl(t.source),
      entityIcon: actionCardIcon ?? t.icon ?? iconUrl(t.source),
      side,
      operation,
      tileName: warningLabel
        ? `${sourceTitle} (${warningLabel})`
        : !t.icon && /^(hatch|butcher|death|drop):/.test(t.id) ? sourceTitle : undefined,
      tileSubLabel: warningLabel
        ?? (!t.icon && /^(hatch|butcher|death|drop):/.test(t.id) ? operation.label : undefined),
      entitySubLabel: !t.icon && /^(hatch|butcher|death|drop):/.test(t.id) ? operation.label : undefined,
      single: {
        inputs: [{ materialId: t.source }],
        outputs: driverTransformOutputs(t).map((output) => ({ materialId: output.target })),
        onAdd: () => runPlacementAction(() => addDriverEdge(nodeId, t, side)),
      },
    };
  };
  const forkCand = (proc: Process): Candidate => ({
    key: proc.id,
    name: `${materialCandidateCatalogName(matId, nameOf(matId), locale)} · ${proc.id.startsWith('deact:') ? t('material.naturalDeactivation') : t('material.hatchAndCull')}`,
    icon: iconUrl(matId), entityIcon: iconUrl(matId), side: 'dest',
    tileName: proc.id.startsWith('deact:') || proc.id.startsWith('cull:') ? materialCandidateCatalogName(matId, nameOf(matId), locale) : undefined,
    tileSubLabel: proc.id.startsWith('deact:') ? t('material.naturalDeactivation') : proc.id.startsWith('cull:') ? t('material.hatchAndCull') : undefined,
    entitySubLabel: proc.id.startsWith('deact:') ? t('material.naturalDeactivation') : proc.id.startsWith('cull:') ? t('material.hatchAndCull') : undefined,
    single: { inputs: proc.inputs, outputs: proc.outputs, onAdd: () => runPlacementAction(() => addEggConversion(nodeId, proc.id)) },
  });
  const systemCand = (candidate: MaterialSystemCandidate, side: 'source' | 'dest'): Candidate => {
    const { template } = candidate;
    const systemName = candidate.source === 'builtin'
      ? localizedBuiltinSystemName(template.name, template.id, locale)
      : template.name;
    const selectedPortLabel = candidate.matchingPortCount > 1
      ? [
          t('material.systemPort', { index: candidate.matchingPortIndex + 1 }),
          candidate.port.temperatureC == null
            ? undefined
            : temperatureLabel(candidate.port.temperatureC),
        ].filter(Boolean).join(' · ')
      : undefined;
    const selectedPortKey = candidate.source === 'builtin'
      ? String(candidate.publicPortIndex)
      : candidate.port.boundaryNodeId;
    return {
      key: `${candidate.source}-system:${template.id}:${side}:${selectedPortKey}`,
      name: systemName,
      icon: template.iconUrl,
      entityIcon: template.iconUrl,
      badge: t('material.system'),
      side,
      tileSubLabel: selectedPortLabel,
      entitySubLabel: selectedPortLabel,
      single: {
        inputs: template.publicPorts
          .filter((port) => port.direction === 'input')
          .map((port) => ({ materialId: port.materialId })),
        outputs: template.publicPorts
          .filter((port) => port.direction === 'output')
          .map((port) => ({ materialId: port.materialId })),
        actionHint: t('material.systemHint'),
        onAdd: () => runPlacementAction(() => {
          if (candidate.source === 'builtin') {
            addBuiltinSystemForMaterial(candidate.template.id, nodeId, side, candidate.publicPortIndex);
          } else {
            addUserSystemForMaterial(candidate.template.id, nodeId, side, candidate.port.boundaryNodeId);
          }
        }),
      },
    };
  };
  const temperatureChangeCand = (
    definition: typeof TEMPERATURE_HEATING | typeof TEMPERATURE_COOLING,
    name: string,
  ): Candidate => ({
    key: `${definition.processId}:${matId}`,
    name,
    icon: definition.icon,
    entityIcon: definition.icon,
    side: 'dest',
    single: {
      inputs: [{ materialId: matId }],
      outputs: [{ materialId: matId }],
      onAdd: () => runPlacementAction(() => {
        const newId = addBareDriver(nodeId, definition.processId, 'dest');
        if (newId) setTemperatureChangeConfig(newId, { materialId: matId });
      }),
    },
  });
  const plantGrowthSourceCand = (): Candidate | null => {
    if (!isPlantGrowthMaterial(matId)) return null;
    const proc = processById.get(`p:${matId}`);
    if (!proc || proc.kind !== 'plant') return null;
    const cfg = {
      ...materialDetailPlantConfig(proc, matId, 'source'),
      output: 'growth' as const,
    };
    const ports = plantPorts(matId, cfg);
    if (!ports.outputs.some((p) => p.materialId === matId)) return null;
    return {
      key: `growth:${matId}`,
      name: `${materialCandidateEntityTitle(proc, locale)} · ${t('material.growth')}`,
      tileName: materialCandidateEntityTitle(proc, locale),
      tileSubLabel: t('material.growth'),
      icon: proc.iconSrc ?? iconUrl(proc.entityId),
      entityIcon: proc.iconSrc ?? iconUrl(proc.entityId),
      side: 'source',
      single: {
        inputs: ports.inputs.map((p) => ({ materialId: p.materialId, rate: p.rate })),
        outputs: ports.outputs.map((p) => ({ materialId: p.materialId, rate: p.rate })),
        onAdd: () => runPlacementAction(() => {
          const newId = addBareDriver(nodeId, proc.id, 'source');
          if (newId) setPlantConfig(newId, cfg);
        }),
      },
    };
  };

  const growthSource = plantGrowthSourceCand();
  const rawInputCands: Candidate[] = [
    ...(growthSource ? [growthSource] : []),
    ...capabilitySources.map((group) => capabilityCand(group, 'source')),
    ...sources.flatMap((g) => (
      splitEntityGroupByCandidateOperation(g).map((group) => optionCand(group, 'source'))
    )),
    ...sourceTransitions.map((p) => transitionCand(p, 'source')),
    ...driverSources.map((transform) => driverCand(transform, 'source')),
    ...systemSources.map((template) => systemCand(template, 'source')),
  ];
  const rawOutputCands: Candidate[] = [
    ...(canTemperatureChangeMaterial(matId) ? [
      temperatureChangeCand(TEMPERATURE_HEATING, t('material.temperatureHeating')),
      temperatureChangeCand(TEMPERATURE_COOLING, t('material.temperatureCooling')),
    ] : []),
    ...capabilityDests.map((group) => capabilityCand(group, 'dest')),
    ...dests.flatMap((g) => (
      splitEntityGroupByCandidateOperation(g).map((group) => optionCand(group, 'dest'))
    )),
    ...destTransitions.map((p) => transitionCand(p, 'dest')),
    ...eggConvs.map(forkCand),
    ...driverDests.map((transform) => driverCand(transform, 'dest')),
    ...systemDests.map((template) => systemCand(template, 'dest')),
  ];
  const operationCand = (
    operation: MaterialCandidateOperation,
    children: readonly Candidate[],
  ): Candidate => {
    const recipes = children.flatMap((child) => {
      if (child.recipes) {
        return child.recipes.map((recipe) => ({
          ...recipe,
          id: `${child.key}::${recipe.id}`,
          entityIcon: recipe.entityIcon ?? child.entityIcon,
          searchText: `${child.name} ${child.tileName ?? ''} ${recipe.searchText ?? ''}`,
          onSelect: () => {
            if (recipe.onSelect) recipe.onSelect();
            else addDriver(recipe.id, child.side);
          },
        }));
      }
      if (!child.single) return [];
      return [{
        id: child.key,
        name: child.tileName ?? child.name,
        inputs: child.single.inputs,
        outputs: child.single.outputs,
        entityIcon: child.entityIcon,
        searchText: `${child.name} ${child.tileSubLabel ?? ''}`,
        onSelect: child.single.onAdd,
      }];
    });
    const representative = children[0];
    return {
      key: `operation:${representative.side}:${operation.id}`,
      name: operation.label,
      tileName: operation.label,
      icon: operation.icon ?? representative.entityIcon,
      entityIcon: operation.icon ?? representative.entityIcon,
      badge: `${children.length}`,
      side: representative.side,
      recipePresentation: {
        searchable: true,
        searchPlaceholder: t('material.searchOptions', { label: operation.label }),
      },
      recipes,
    };
  };
  const groupedCandidates = (candidates: readonly Candidate[]): Candidate[] => (
    groupMaterialCandidatesByOperation(candidates).map((entry) => (
      entry.kind === 'candidate'
        ? entry.candidate
        : operationCand(entry.operation, entry.candidates)
    ))
  );
  const inputCands = groupedCandidates(rawInputCands);
  const outputCands = groupedCandidates(rawOutputCands);

  return (
    <DetailPanel icon={iconUrl(matId)} name={name} bodyClass="p-2.5" onClose={onClose}>
      {/* 真实边的优先级用底栏工具设置；独立运输口也可在本面板设置。 */}
      {multiPrimaryElement && (
        <ItemMaterialSection
          materialId={matId}
          binding={itemMaterial}
          onSet={(primaryElementId) => setItemMaterial(nodeId, primaryElementId)}
        />
      )}
      {canTemperatureChangeMaterial(matId) && temperatureRelevant && (
        <TemperatureSection
          matId={matId}
          config={materialNodeData?.temperature}
          valueC={temperatureValueC}
          source={temperatureSource}
          solveDirty={solveDirty}
          variables={temperatureVariables}
          onSet={(config) => setMaterialTemperature(nodeId, config)}
          onVariableNameCommit={(name) => setTemperatureVariableName(nodeId, name)}
        />
      )}
      {setSystemInterfaceDirection && (
        <SystemInterfaceSection
          matId={matId}
          direction={foldPortDirection}
          onSet={(direction) => runPlacementAction(() => setSystemInterfaceDirection(direction))}
        />
      )}
      <ExternalSection key={`${nodeId}:${matId}`} matId={matId} port={externalPort} quantity={quantity}
        settlement={materialNodeData && supportsMaterialSurplusPolicy(materialNodeData) ? selectedSettlement : undefined} settlementIntermediate={settlementIntermediate}
        nodeId={nodeId} pending={quantityPending}
        onSetSettlement={(mode) => runPlacementAction(() => setMaterialSettlement(nodeId, mode))}
        onSet={(port) => runPlacementAction(() => setSettlement(port))}
        onFixedValueCommit={mobile ? onClose : undefined} />
      <StockRunwaySection nodeId={nodeId} matId={matId} stockAmount={materialNodeData?.stockAmount}
        pending={quantityPending || quantityBlocked || solveDirty}
        onSetStock={(amount) => setMaterialStockAmount(nodeId, amount)} />
      <TransportSection matId={matId} itemMaterial={itemMaterial} phase={phase} transport={transportConfig} channelUsage={logisticsChannelUsage}
        onSet={(transport) => runPlacementAction(() => setMaterialTransport(nodeId, transport))} />
      <SideSection io="in" cands={inputCands} expandedKey={open} onToggle={setOpen} addDriver={addDriver} onActionComplete={mobile ? onClose : undefined} />
      <SideSection io="out" cands={outputCands} expandedKey={open} onToggle={setOpen} addDriver={addDriver} onActionComplete={mobile ? onClose : undefined} />
    </DetailPanel>
  );
}

function itemMaterialSourceKey(source: NonNullable<MaterialNodeData['itemMaterial']>['source']): 'recipe' | 'prefab' | 'state' | 'manual' {
  switch (source) {
    case 'recipe': return 'recipe';
    case 'prefab': return 'prefab';
    case 'state': return 'state';
    default: return 'manual';
  }
}

function ItemMaterialSection({ materialId, binding, onSet }: {
  materialId: string;
  binding?: MaterialNodeData['itemMaterial'];
  onSet: (primaryElementId: string | null) => void;
}) {
  const { t } = useTranslation('detail');
  const options = itemPrimaryElementIds(materialId);
  const lockedByUpstream = binding != null && binding.source !== 'manual';
  return (
    <section className="mb-3 flex flex-col gap-1.5" data-material-primary-element>
      <SelectSettingRow label={t('material.primaryMaterial')}
        className="disabled:cursor-not-allowed disabled:bg-surface-subtle disabled:text-ink-soft"
        value={binding?.primaryElementId ?? ''}
        disabled={lockedByUpstream}
        onChange={(event) => onSet(event.target.value || null)}>
          <option value="">{t('material.unspecified')}</option>
          {options.map((primaryElementId) => (
            <option key={primaryElementId} value={primaryElementId}>{nameOf(primaryElementId)}</option>
          ))}
      </SelectSettingRow>
      <CalculationDisclosure summary={binding ? `${nameOf(binding.primaryElementId)} · ${t(`material.source.${itemMaterialSourceKey(binding.source)}`)}` : t('material.primaryUnspecified')}>
        <p>{binding
          ? t('material.primaryHint', { material: nameOf(binding.primaryElementId) })
          : t('material.primaryUnspecifiedHint')}</p>
      </CalculationDisclosure>
    </section>
  );
}

function temperatureSourceKey(source: DisplayedMaterialTemperatureInfo['source'] | undefined): 'fixed' | 'solved' | 'variable' | 'producer' | 'temperatureChange' | 'transition' | 'edge' | 'pending' {
  switch (source) {
    case 'fixed': return 'fixed';
    case 'solved': return 'solved';
    case 'variable': return 'variable';
    case 'producer': return 'producer';
    case 'temperature-change': return 'temperatureChange';
    case 'transition': return 'transition';
    case 'edge': return 'edge';
    default: return 'pending';
  }
}

type TemperatureEditorMode = 'pending' | 'fixed' | 'variable';

function temperatureEditorMode(config: MaterialTemperatureConfig | undefined): TemperatureEditorMode {
  if (config?.mode === 'variable') return 'variable';
  if (config?.mode === 'fixed' || config?.mode === 'default') return 'fixed';
  return 'pending';
}

function TemperatureSection({
  matId,
  config,
  valueC,
  source,
  solveDirty,
  variables,
  onSet,
  onVariableNameCommit,
}: {
  matId: string;
  config?: MaterialTemperatureConfig;
  valueC?: number;
  source?: DisplayedMaterialTemperatureInfo['source'];
  solveDirty: boolean;
  variables: readonly TemperatureVariableSummary[];
  onSet: (config: MaterialTemperatureConfig) => void;
  onVariableNameCommit: (name: string) => string | undefined;
}) {
  const { t } = useTranslation('detail');
  const configuredMode = temperatureEditorMode(config);
  const [mode, setMode] = useState<TemperatureEditorMode>(configuredMode);
  const [variableNameDraft, setVariableNameDraft] = useState(config?.mode === 'variable' ? config.variableName ?? '' : '');
  const [variableOptionsOpen, setVariableOptionsOpen] = useState(false);
  const [activeVariableIndex, setActiveVariableIndex] = useState(-1);
  const variableInputRef = useRef<HTMLInputElement>(null);
  const variableListPointerDownRef = useRef(false);
  const committedVariableNameRef = useRef(config?.mode === 'variable'
    ? normalizeTemperatureVariableName(config.variableName ?? '')
    : '');
  const variableListId = `temperature-variable-names-${useId().replace(/:/g, '')}`;
  useEffect(() => setMode(configuredMode), [configuredMode]);
  useEffect(() => {
    const name = config?.mode === 'variable' ? normalizeTemperatureVariableName(config.variableName ?? '') : '';
    committedVariableNameRef.current = name;
    setVariableNameDraft(name);
    setVariableOptionsOpen(false);
    setActiveVariableIndex(-1);
  }, [config?.mode, config?.variableName]);
  const staleSolvedValue = solveDirty && (config?.mode === 'solve' || config?.mode === 'variable');
  const shown = !staleSolvedValue && Number.isFinite(valueC) ? Math.round((valueC ?? 0) * 100) / 100 : undefined;
  const sourceLabel = t(`material.temperatureSource.${temperatureSourceKey(source)}`);
  const selectedVariableName = config?.mode === 'variable'
    ? normalizeTemperatureVariableName(config.variableName ?? '')
    : '';
  const selectedVariableIndex = variables.findIndex((variable) => variable.name === selectedVariableName);
  const selectedVariable = variables.find((variable) => variable.name === selectedVariableName);
  const range = materialTemperatureRangeC(matId);
  const outsideStableRange = shown != null
    && ((range.minC != null && shown < range.minC) || (range.maxC != null && shown > range.maxC));
  const setEditorMode = (nextMode: TemperatureEditorMode) => {
    setMode(nextMode);
    if (nextMode === 'pending') onSet({ mode: 'solve' });
    if (nextMode === 'fixed') onSet({ mode: 'fixed', valueC: shown ?? config?.valueC ?? 20 });
    if (nextMode === 'variable') {
      setVariableNameDraft(config?.mode === 'variable' ? config.variableName ?? '' : '');
    }
  };
  const commitVariableName = () => {
    const name = normalizeTemperatureVariableName(variableNameDraft);
    if (!name) {
      setVariableNameDraft('');
      setMode('pending');
      if (!committedVariableNameRef.current && configuredMode === 'pending') return;
      committedVariableNameRef.current = '';
      onSet({ mode: 'solve' });
      return;
    }
    setVariableNameDraft(name);
    if (name === committedVariableNameRef.current && config?.mode === 'variable') return;
    committedVariableNameRef.current = name;
    onVariableNameCommit(name);
  };
  const chooseVariableName = (rawName: string) => {
    const name = normalizeTemperatureVariableName(rawName);
    if (!name) return;
    setVariableNameDraft(name);
    setVariableOptionsOpen(false);
    setActiveVariableIndex(-1);
    if (name === committedVariableNameRef.current && config?.mode === 'variable') return;
    committedVariableNameRef.current = name;
    onVariableNameCommit(name);
  };
  const toggleVariableNames = () => {
    if (variables.length === 0) return;
    variableInputRef.current?.focus();
    setVariableOptionsOpen((open) => {
      const nextOpen = !open;
      setActiveVariableIndex(nextOpen ? Math.max(0, selectedVariableIndex) : -1);
      return nextOpen;
    });
  };
  const moveActiveVariable = (delta: -1 | 1) => {
    if (variables.length === 0) return;
    setVariableOptionsOpen(true);
    setActiveVariableIndex((current) => {
      if (!variableOptionsOpen || current < 0) {
        return selectedVariableIndex >= 0
          ? selectedVariableIndex
          : delta > 0 ? 0 : variables.length - 1;
      }
      return (current + delta + variables.length) % variables.length;
    });
  };
  const restoreCommittedVariableName = () => {
    setVariableNameDraft(config?.mode === 'variable' ? config.variableName ?? '' : '');
    setVariableOptionsOpen(false);
    setActiveVariableIndex(-1);
  };
  const summary = mode === 'variable' && selectedVariable
    ? `${selectedVariable.name}${shown != null ? ` = ${temperatureLabel(shown)}` : ''}`
    : shown != null
      ? `${temperatureLabel(shown)} · ${sourceLabel}`
      : t('material.temperaturePending');
  return (
    <section className="mb-3 flex flex-col gap-2" data-material-temperature>
      <TwoCardSettingRow label={t('material.temperatureEditor.mode')}>
        <Seg value={mode} onChange={setEditorMode} ariaLabel={t('material.temperatureEditor.mode')} options={[
          { v: 'pending', label: t('material.temperatureEditor.modeOptions.pending'), activeClassName: 'bg-white text-purple-700 shadow-sm' },
          { v: 'fixed', label: t('material.temperatureEditor.modeOptions.fixed'), activeClassName: 'bg-white text-blue-600 shadow-sm' },
          { v: 'variable', label: t('material.temperatureEditor.modeOptions.variable'), activeClassName: 'bg-white text-temperature-variable shadow-sm' },
        ]} />
      </TwoCardSettingRow>
      {mode === 'fixed' && (
        <OneCardSettingRow label={t('material.temperatureEditor.fixedValue')}>
          <DraftNumberUnitField value={config?.mode === 'fixed' || config?.mode === 'default' ? config.valueC ?? shown ?? '' : shown ?? ''}
            unit="°C" step={0.1} tone="fixed" onCommit={(raw) => {
              const parsed = Number(raw);
              if (raw.trim() && Number.isFinite(parsed)) onSet({ mode: 'fixed', valueC: parsed });
            }} />
        </OneCardSettingRow>
      )}
      {mode === 'variable' && (
        <>
          <TwoCardSettingRow label={t('material.temperatureEditor.variableName')}
            labelClassName="text-[11px] font-bold text-ink-soft">
            <div className="relative min-w-0" data-temperature-variable-combobox
              onBlur={(event) => {
                if (event.currentTarget.contains(event.relatedTarget as Node | null)) return;
                const nextTarget = event.relatedTarget as HTMLElement | null;
                // 切换三态时直接丢弃输入草稿；最终只执行用户点击的模式修改。
                if (nextTarget?.getAttribute('role') === 'radio'
                  && nextTarget.closest('[data-material-temperature]')) {
                  restoreCommittedVariableName();
                  return;
                }
                // 拖动长候选列表的滚动条可能短暂移走焦点，不应提前提交草稿。
                if (variableListPointerDownRef.current) return;
                setVariableOptionsOpen(false);
                setActiveVariableIndex(-1);
                commitVariableName();
              }}>
              <TextField ref={variableInputRef} value={variableNameDraft}
                maxLength={MAX_TEMPERATURE_VARIABLE_NAME_CODE_POINTS} tone="variable"
                role="combobox" aria-autocomplete="list" aria-expanded={variableOptionsOpen}
                aria-controls={variableListId} autoComplete="off"
                aria-activedescendant={variableOptionsOpen && activeVariableIndex >= 0
                  ? `${variableListId}-option-${activeVariableIndex}`
                  : undefined}
                placeholder={t('material.temperatureEditor.variableNamePlaceholder')}
                aria-label={t('material.temperatureEditor.variableName')}
                onChange={(event) => setVariableNameDraft(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === 'Enter' && !event.nativeEvent.isComposing) {
                    event.preventDefault();
                    const activeVariable = variableOptionsOpen ? variables[activeVariableIndex] : undefined;
                    if (activeVariable) {
                      chooseVariableName(activeVariable.name);
                      return;
                    }
                    setVariableOptionsOpen(false);
                    setActiveVariableIndex(-1);
                    commitVariableName();
                  }
                  if (event.key === 'Escape') {
                    event.preventDefault();
                    restoreCommittedVariableName();
                  }
                  if ((event.key === 'ArrowDown' || event.key === 'ArrowUp') && variables.length > 0) {
                    event.preventDefault();
                    moveActiveVariable(event.key === 'ArrowDown' ? 1 : -1);
                  }
                }}
                className="w-full pr-9" />
              <button type="button" disabled={variables.length === 0}
                onMouseDown={(event) => event.preventDefault()} onClick={toggleVariableNames}
                aria-label={t('material.temperatureEditor.variablePickerAria')}
                aria-expanded={variableOptionsOpen} aria-controls={variableListId}
                onKeyDown={(event) => {
                  if (event.key !== 'Escape') return;
                  event.preventDefault();
                  restoreCommittedVariableName();
                  variableInputRef.current?.focus();
                }}
                className="absolute inset-y-px right-px flex w-8 items-center justify-center text-ink-soft transition enabled:hover:text-temperature-variable disabled:opacity-30">
                <svg viewBox="0 0 16 16" className={`h-3.5 w-3.5 transition-transform ${variableOptionsOpen ? 'rotate-180' : ''}`}
                  fill="none" aria-hidden="true">
                  <path d="M3.5 6 8 10.5 12.5 6" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" />
                </svg>
              </button>
              {variableOptionsOpen && variables.length > 0 && (
                <div id={variableListId} role="listbox"
                  onPointerDownCapture={() => {
                    variableListPointerDownRef.current = true;
                    requestAnimationFrame(() => {
                      variableListPointerDownRef.current = false;
                      variableInputRef.current?.focus({ preventScroll: true });
                    });
                  }}
                  className="absolute left-0 right-0 top-full z-30 -mt-px max-h-36 overflow-auto border border-line bg-white p-1 shadow-lg">
                  {variables.map((variable, index) => (
                    <button key={variable.name} id={`${variableListId}-option-${index}`}
                      type="button" role="option" tabIndex={-1}
                      aria-selected={index === activeVariableIndex}
                      onMouseDown={(event) => event.preventDefault()}
                      onMouseEnter={() => setActiveVariableIndex(index)}
                      onClick={() => chooseVariableName(variable.name)}
                      className={`flex w-full items-center justify-between px-2 py-1.5 text-left text-xs font-bold text-ink hover:bg-temperature-variable/[0.07] ${
                        index === activeVariableIndex ? 'bg-temperature-variable/[0.07] text-temperature-variable' : ''
                      }`}>
                      <span>{variable.name}</span>
                      <span className="text-[10px] font-semibold text-ink-soft">
                        {t('material.temperatureEditor.memberCount', { count: variable.memberNodeIds.length })}
                      </span>
                    </button>
                  ))}
                </div>
              )}
            </div>
          </TwoCardSettingRow>
          <Callout tone="info">{t('material.temperatureEditor.variableHint')}</Callout>
        </>
      )}
      {outsideStableRange && <Callout tone="warn">{t('material.temperatureEditor.outsideStableRange')}</Callout>}
      <CalculationDisclosure summary={summary}>
        <MetricRows rows={[
          { label: t('material.temperatureSourceLabel'), value: sourceLabel },
          { label: t('material.stableRange'), value: materialTemperatureRangeLabel(matId) },
          ...(selectedVariable ? [{ label: t('material.temperatureEditor.variableSelect'), value: selectedVariable.name }] : []),
          ...(selectedVariable ? [{ label: t('material.temperatureEditor.members'), value: t('material.temperatureEditor.memberCount', { count: selectedVariable.memberNodeIds.length }) }] : []),
        ]} />
        <p className="mt-2">{t('material.temperatureHint')}</p>
      </CalculationDisclosure>
    </section>
  );
}

function SystemInterfaceSection({ matId, direction, onSet }: {
  matId: string;
  direction?: 'input' | 'output';
  onSet: (direction: 'input' | 'output' | null) => void;
}) {
  const { t } = useTranslation('detail');
  const cards: { direction: 'input' | 'output' | null; name: string; icon: string; tip: string }[] = [
    { direction: null, name: t('material.boundary.follow'), icon: iconUrl(matId), tip: t('material.boundary.followHint') },
    { direction: 'input', name: t('material.boundary.externalInput'), icon: IO_INPUT, tip: t('material.boundary.externalInputHint') },
    { direction: 'output', name: t('material.boundary.externalOutput'), icon: IO_OUTPUT, tip: t('material.boundary.externalOutputHint') },
  ];
  return (
    <section className="mb-3 flex flex-col gap-2.5" data-system-interface>
      <div className="text-xs font-bold text-ink" title={t('material.systemInterfaceHint')}>
        {t('material.systemInterface')}
      </div>
      <SquareCardGrid>
        {cards.map((card) => (
          <DetailTile
            key={card.direction ?? 'follow'}
            name={card.name}
            icon={card.icon}
            active={(direction ?? null) === card.direction}
            title={card.tip}
            iconClass="h-11 w-11"
            onClick={() => onSet(card.direction)}
          />
        ))}
      </SquareCardGrid>
    </section>
  );
}

// 全画布结算与运输连接、折叠系统接口各自独立。
function ExternalSection({ matId, port, settlement, settlementIntermediate = true, nodeId, pending, quantity, onSet, onSetSettlement, onFixedValueCommit }: {
  matId: string;
  port?: MaterialExternalPort;
  settlement?: MaterialSettlement;
  settlementIntermediate?: boolean;
  nodeId: string;
  pending: boolean;
  onSetSettlement: (mode: MaterialSettlement) => void;
  quantity: MaterialQuantityPresentation;
  onSet: (p: MaterialExternalPort | null) => void;
  onFixedValueCommit?: () => void;
}) {
  useUnitPreferences();
  const { t } = useTranslation('detail');
  const { t: tInteraction } = useTranslation('interaction');
  const issue = useStore((s) => s.solveTrace.materialSurplusIssues?.find((entry) => entry.material === nodeId));
  const sourceOnDemand = port?.mode === 'balance' && port.dir === 'in';
  const legacyBalance = settlement == null && port?.mode === 'balance';
  const processAllActive = settlement === 'all' && settlementIntermediate;
  const pin = port?.mode === 'pin';
  const sourceDisplayValue = port?.mode === 'pin' ? flowSourceDisplayValue(matId, port.value, port.source) : undefined;
  const portKind: BKind = pin ? (port!.value < 0 ? 'in' : 'out') : sourceOnDemand ? 'in' : legacyBalance ? 'balance' : 'none';
  const [sel, setSel] = useState<BKind>(portKind);
  const [invalidAmount, setInvalidAmount] = useState(false);
  useEffect(() => setSel(portKind), [portKind]);
  const unit = flowUnitLabel(matId);
  const cards: { k: BKind; name: string; icon: ReactNode; tip: string }[] = [
    { k: 'none', name: t('material.boundary.follow'), icon: iconUrl(matId), tip: t('material.boundary.followHint') },
    {
      k: 'in',
      name: t('material.boundary.fixedInput'),
      icon: IO_INPUT,
      tip: t('material.boundary.fixedInputHint'),
    },
    {
      k: 'out',
      name: t('material.boundary.fixedOutput'),
      icon: IO_OUTPUT,
      tip: t('material.boundary.fixedOutputHint'),
    },
    ...(settlement == null ? [{ k: 'balance' as const, name: t('material.boundary.balance'),
      icon: <MaterialSettlementIcon mode="breakpoint" className="h-full w-full" />, tip: t('material.boundary.balanceHint') }] : []),
  ];
  const choose = (k: BKind) => {
    setInvalidAmount(false);
    setSel(k);
    if (k === 'none') {
      if (settlement) onSetSettlement('normal');
      onSet(null);
    } else if (k === 'balance') onSet({ mode: 'balance', dir: 'out' });
    // 固定输入/输出只在用户填值后写入 pin；单独点选不会悄悄变成自动外部口。
  };
  const setVal = (raw: string) => {
    const dir: 'in' | 'out' = sel === 'in' ? 'in' : 'out';
    const nextPort = materialQuantityInput(raw, matId, dir);
    if (!nextPort) {
      setInvalidAmount(true);
      setSel(portKind);
      return;
    }
    setInvalidAmount(false);
    onSet(nextPort);
    onFixedValueCommit?.();
  };
  return (
    <section className="mb-3 flex flex-col gap-2.5" data-material-settlement>
      <div className="text-xs font-bold text-ink" title={t('material.settlementHint')}>
        {t('material.settlement')}
      </div>
      <SquareCardGrid role="group" aria-label={t('material.settlement')} data-material-settlement-controls>
        {cards.map(({ k, name, icon, tip }) => {
          const on = sel === k && (k !== 'none' || !settlement || settlement === 'normal');
          return (
            <DetailTile key={k} name={name} icon={icon} active={on} title={tip}
              iconClass="h-11 w-11"
              onClick={() => choose(k)} />
          );
        })}
        {settlement && (['breakpoint', 'all'] as const).map((mode) => {
          const active = settlement === mode;
          const name = t(mode === 'breakpoint' ? 'material.surplus.hold' : 'material.surplus.all');
          return (
            <div key={mode} data-material-settlement-option={mode}>
              <DetailTile name={name} active={active} inactive={!settlementIntermediate} iconClass="h-11 w-11"
                icon={<MaterialSettlementIcon mode={mode} className="h-full w-full" />}
                title={!settlementIntermediate ? `${name}: ${t('material.settlementEndpointHint')}`
                  : t(mode === 'breakpoint' ? 'material.surplus.holdHint' : 'material.surplus.allHint')}
                onClick={() => onSetSettlement(active ? 'normal' : mode)} />
            </div>
          );
        })}
      </SquareCardGrid>
      {settlement && !settlementIntermediate && <p className="text-[11px] leading-5 text-ink-soft">{t('material.settlementEndpointHint')}</p>}
      {settlementIntermediate && settlement && settlement !== 'normal' && (
        <p className="text-[11px] leading-5 text-ink-soft">
          {t(settlement === 'all' ? 'material.surplus.allHint' : 'material.surplus.holdHint')}
        </p>
      )}
      {(sel === 'in' || sel === 'out') && (
        <OneCardSettingRow label={t(sel === 'in' ? 'material.fixedInputAmount' : 'material.fixedOutputAmount')} labelClassName="text-xs font-bold text-ink">
          <DraftNumberUnitField key={pin ? port!.value : sel} min={0} unit={unit}
            value={pin && portKind === sel ? sourceDisplayValue ?? flowDisplayValue(matId, Math.abs(port!.value)) : ''}
            placeholder={sourceOnDemand ? t('material.boundary.onDemand') : '0'} onCommit={setVal} />
        </OneCardSettingRow>
      )}
      {invalidAmount && <p role="alert" className="text-xs text-danger">{t('material.positiveAmountRequired')}</p>}
      {(pin || sourceOnDemand) && (
        <MetricRows rows={quantity.ready ? [
          { label: tInteraction(portKind === 'in' ? 'material.quantity.actualInput' : 'material.quantity.actualOutput'),
            value: flowLabel(matId, portKind === 'in' ? quantity.actualInput! : quantity.actualOutput!) },
          ...(pin && port.value < 0 ? [{ label: tInteraction('material.quantity.unusedSupply'),
            value: flowLabel(matId, quantity.unusedSupply ?? 0) }] : []),
        ] : [{ label: tInteraction('material.quantity.result'), value: tInteraction('material.quantity.pending') }]} />
      )}
      {processAllActive && (
        <MetricRows rows={[{ label: tInteraction('material.quantity.surplus'),
          value: quantity.ready ? flowLabel(matId, quantity.surplus ?? 0) : tInteraction('material.quantity.pending') }]} />
      )}
      {processAllActive && !pending && issue && (
        <p role="alert" className="text-[11px] leading-5 text-warning" data-material-surplus-issue={issue.reason}>
          {t('material.surplus.issues.must-use-conflict')}
        </p>
      )}
    </section>
  );
}

/** 可选「已有库存 → 可维持供应周期」估算。纯派生展示，不修改外部端口或触发重新求解。 */
function StockRunwaySection({ nodeId, matId, stockAmount, pending, onSetStock }: {
  nodeId: string;
  matId: string;
  stockAmount?: number;
  pending: boolean;
  onSetStock: (amount: number | undefined) => void;
}) {
  useUnitPreferences();
  const { t } = useTranslation('detail');
  const edges = useStore((s) => s.edges);
  const traceEdges = useStore((s) => s.solveTrace.edges);
  const externalOutputGs = useStore((s) => s.balance.find((entry) => entry.nodeId === nodeId)?.externalOutput);
  const [massScale, setMassScale] = useState<'kg' | 't'>('kg');
  const [invalidStock, setInvalidStock] = useState(false);
  const unitKind = stockRunwayUnitKind(matId);
  if (!unitKind) return null;

  const isKg = unitKind === 'kg';
  const factor = isKg && massScale === 't' ? 1000 : 1;
  const unitLabel = isKg && massScale === 't' ? 't' : flowUnitWord(matId);
  const fieldValue = stockAmount != null && Number.isFinite(stockAmount)
    ? Number((stockAmount / factor).toPrecision(10))
    : '';
  const runway = materialStockRunway({
    nodeId,
    materialId: matId,
    stockAmount,
    edges,
    traceEdges,
    externalOutputGs,
    pending,
  });

  const commitStock = (raw: string) => {
    const trimmed = raw.trim();
    if (!trimmed) {
      setInvalidStock(false);
      onSetStock(undefined);
      return;
    }
    const parsed = Number(trimmed);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      setInvalidStock(true);
      return;
    }
    setInvalidStock(false);
    onSetStock(parsed * factor);
  };

  const unitControl = isKg ? (
    <button type="button" className="cursor-pointer underline decoration-dotted underline-offset-2"
      title={t('material.stockRunway.switchMassUnit')}
      onClick={() => { setMassScale((prev) => (prev === 'kg' ? 't' : 'kg')); setInvalidStock(false); }}>
      {unitLabel}
    </button>
  ) : unitLabel;

  const resultValue = runway.status === 'ok'
    ? t('material.stockRunway.cyclesValue', { cycles: formatStockCycles(runway.cycles ?? 0, 2) })
    : runway.status === 'no-consumption'
      ? t('material.stockRunway.unlimited')
      : t('material.stockRunway.pending');

  return (
    <section className="mb-3 flex flex-col gap-2.5" data-material-stock-runway>
      <div className="text-xs font-bold text-ink">{t('material.stockRunway.title')}</div>
      <OneCardSettingRow label={t('material.stockRunway.stockLabel')} labelClassName="text-xs font-bold text-ink">
        <DraftNumberUnitField key={`${nodeId}:${stockAmount ?? 'empty'}:${massScale}`} min={0} unit={unitControl}
          value={fieldValue} placeholder={t('material.stockRunway.stockPlaceholder')} onCommit={commitStock} />
      </OneCardSettingRow>
      {invalidStock && <p role="alert" className="text-xs text-danger">{t('material.positiveAmountRequired')}</p>}
      {stockAmount != null && stockAmount > 0 && (
        <MetricRows rows={[
          { label: t('material.stockRunway.consumptionLabel'), value: flowLabel(matId, runway.netConsumptionGs) },
          { label: t('material.stockRunway.cyclesLabel'), value: resultValue,
            tone: runway.status === 'ok' ? 'positive' : 'default' },
        ]} />
      )}
      <p className="text-[11px] leading-5 text-ink-soft">{t('material.stockRunway.hint')}</p>
    </section>
  );
}

function TransportSection({ matId, itemMaterial, phase, transport, channelUsage, onSet }: {
  matId: string;
  itemMaterial?: MaterialNodeData['itemMaterial'];
  phase: TransportPhase;
  transport?: MaterialTransport;
  channelUsage: ReadonlyMap<string, LogisticsChannelUsage>;
  onSet: (transport: MaterialTransport | null) => void;
}) {
  const { t } = useTranslation('detail');
  const { t: tCommon, i18n } = useTranslation('common');
  const enabled = transport != null;
  const selectedRole = transport ? transport.role ?? 'pending' : 'off';
  const lineNoun = t(phase === 'gas' ? 'material.transport.gasPipe'
    : phase === 'liquid' ? 'material.transport.liquidPipe'
    : phase === 'power' ? 'material.transport.grid'
    : phase === 'heat' ? 'material.transport.heatPipe'
    : phase === 'other' ? 'material.transport.transfer' : 'material.transport.rail');
  const cards: { role: 'off' | 'deposit' | 'withdraw'; name: string; icon: string }[] = [
    { role: 'off', name: t('material.transport.off'), icon: iconUrl(matId) },
    { role: 'deposit', name: t('material.boundary.deposit', { line: lineNoun }), icon: logisticsPortIcon(phase, 'deposit') },
    { role: 'withdraw', name: t('material.boundary.withdraw', { line: lineNoun }), icon: logisticsPortIcon(phase, 'withdraw') },
  ];
  const activeChannel = normalizeLogisticsChannel(transport?.channel);
  const activeMeta = logisticsChannelMeta(activeChannel);
  const usedChannels = [...channelUsage.keys()].map((id) => logisticsChannelMeta(id));
  const customActive = LOGISTICS_CHANNELS.some((item) => item.id === activeMeta.id) ? [] : [activeMeta];
  const visibleChannels = [...new Map([...customActive, ...LOGISTICS_CHANNELS, ...usedChannels].map((item) => [item.id, item])).values()];
  const setChannel = (nextChannel: string) => {
    if (transport) onSet({ ...transport, channel: normalizeLogisticsChannel(nextChannel) });
  };
  const setRole = (role: 'off' | 'deposit' | 'withdraw') => {
    if (role === 'off') {
      onSet(null);
      return;
    }
    // 新连接先与同物质的反向端点配色；没有对应端点时才按全局同方向数量均衡。
    // 并列按列表顺序，已有连接切换方向时保留原色。
    const channel = transport?.channel ?? defaultLogisticsChannelForRole(
      matId, itemMaterial, role, visibleChannels.map((candidate) => candidate.id), channelUsage,
    ) ?? visibleChannels[0].id;
    onSet({ ...transport, channel, role });
  };
  return (
    <section className="mb-3 flex flex-col gap-2.5" data-material-transport>
      <div className="text-xs font-bold text-ink" title={t('material.transport.hint')}>
        {t('material.transport.title')}
      </div>
      <SquareCardGrid role="group" aria-label={t('material.transport.title')}>
        {cards.map((card) => (
          <DetailTile key={card.role} name={card.name} icon={card.icon}
            active={selectedRole === card.role} iconClass="h-11 w-11"
            onClick={() => setRole(card.role)} />
        ))}
      </SquareCardGrid>
      {selectedRole === 'pending' && (
        <p role="status" className="text-[11px] font-semibold leading-5 text-amber-700">{t('material.transport.directionRequired')}</p>
      )}
      {enabled && (
        <TwoCardSettingRow label={t('material.lineColor', { line: lineNoun })}
          labelClassName="text-[11px] font-normal text-ink-soft">
          <div className="grid grid-cols-5 gap-1">
              {visibleChannels.map((channel) => {
                const on = activeChannel === channel.id;
                const channelText = localizedLogisticsChannel(channel, tCommon, i18n.resolvedLanguage);
                return (
                  <button key={channel.id} type="button" onClick={() => setChannel(channel.id)}
                    title={t('material.channelHint', { channel: channelText.name, line: lineNoun })}
                    aria-label={t('material.channelAria', { channel: channelText.name, line: lineNoun })}
                    aria-pressed={on}
                    className={`grid aspect-square min-w-0 place-items-center border text-[10px] font-extrabold transition ${on ? 'border-ink shadow-[var(--shadow-control)]' : 'border-border hover:border-ink-soft'}`}
                    style={{ background: channel.color, color: '#fff', boxShadow: on ? `0 0 0 2px ${channel.soft}` : undefined }}>
                    {channelText.label}
                  </button>
                );
              })}
          </div>
        </TwoCardSettingRow>
      )}
      {enabled && transport.role != null && (
        <SelectSettingRow label={t('material.transport.priority')}
          labelClassName="text-[11px] font-normal text-ink-soft"
          value={transport.priority ?? DEFAULT_LOGISTICS_PRIORITY}
          title={t('material.transport.priorityHint')}
          onChange={(event) => {
            const priority = Number(event.target.value);
            onSet({ ...transport, priority: priority === DEFAULT_LOGISTICS_PRIORITY ? undefined : priority });
          }}>
          {Array.from({ length: 9 }, (_, index) => index + 1).map((priority) => (
            <option key={priority} value={priority}>
              {priority === DEFAULT_LOGISTICS_PRIORITY ? t('material.transport.priorityDefault', { priority }) : priority}
            </option>
          ))}
        </SelectSettingRow>
      )}
    </section>
  );
}

// 一类(输入/输出)：方向段标(白口/绿口 + rose/emerald 顶边) + 候选图标网格 → 点开:实体显各配方卡(点选直接合法添加),非实体显单卡+添加键。
function SideSection({ io, cands, expandedKey, onToggle, addDriver, onActionComplete }: {
  io: 'in'; cands: Candidate[]; expandedKey: string | null; onToggle: (k: string | null) => void; addDriver: (recipeId: string, side: 'source' | 'dest') => void; onActionComplete?: () => void;
} | {
  io: 'out'; cands: Candidate[]; expandedKey: string | null; onToggle: (k: string | null) => void; addDriver: (recipeId: string, side: 'source' | 'dest') => void; onActionComplete?: () => void;
}) {
  const { t } = useTranslation('detail');
  const isIn = io === 'in';
  const expanded = cands.find((c) => c.key === expandedKey);
  const expandedIndex = expanded ? cands.findIndex((c) => c.key === expanded.key) : -1;
  const expandedRowEndIndex = expandedIndex >= 0 ? Math.min(cands.length - 1, Math.floor(expandedIndex / 3) * 3 + 2) : -1;
  const primaryExpandedCards = expanded ? (
    expanded.recipes ? (
      <RecipePicker
        items={expanded.recipes.map((r) => ({
          id: r.id,
          title: r.name,
          power: r.power,
          powerGenerated: r.powerGenerated,
          entityIcon: r.entityIcon ?? expanded.entityIcon,
          inputs: r.inputs,
          outputs: r.outputs,
          groupId: r.groupId,
          searchText: r.searchText,
        }))}
        selectedIds={[]}
        mode="single"
        showToggle={false}
        searchable={expanded.recipePresentation?.searchable}
        searchPlaceholder={expanded.recipePresentation?.searchPlaceholder}
        groups={expanded.recipePresentation?.groups}
        onSelect={(recipeId) => {
          const recipe = expanded.recipes?.find((item) => item.id === recipeId);
          if (recipe?.onSelect) recipe.onSelect();
          else addDriver(recipeId, expanded.side);
          onToggle(null);
          onActionComplete?.();
        }}
      />
    ) : expanded.single ? (
      <div className="flex flex-col gap-1.5" title={expanded.single.actionHint ?? t('material.addHint', { direction: t(isIn ? 'material.input' : 'material.output') })}>
        <ConversionCard title={expanded.name} clickable entityIcon={expanded.entityIcon} inputs={expanded.single.inputs} outputs={expanded.single.outputs}
          entitySubLabel={expanded.entitySubLabel} entitySubClass="text-accent"
          onClick={() => {
            expanded.single!.onAdd();
            if (expanded.single!.closeAfterAdd !== false) {
              onToggle(null);
              onActionComplete?.();
            }
          }} />
        {expanded.single.secondary && (
          <button type="button" title={expanded.single.secondary.title} onClick={() => { expanded.single!.secondary!.onClick(); onActionComplete?.(); }}
            className="self-end border border-accent/25 bg-accent-surface px-2.5 py-1 text-[11px] font-bold text-accent transition hover:bg-accent-surface/80">
            {expanded.single.secondary.label}
          </button>
        )}
        {expanded.single.inlineContent}
      </div>
    ) : null
  ) : null;
  const expandedCards = expanded && primaryExpandedCards ? (
    <div className="flex flex-col gap-1.5">
      {primaryExpandedCards}
    </div>
  ) : null;
  return (
    <section className="mb-3 flex flex-col gap-2.5" data-material-side={io}>
      <div className="flex items-center justify-between gap-2 text-xs font-bold text-ink">
        <span className="flex items-center gap-1.5">
        <img src={isIn ? IO_INPUT : IO_OUTPUT} alt="" className="h-4 w-4 shrink-0 object-contain opacity-75" onError={hideOnErr} />
        {t(isIn ? 'material.sources' : 'material.destinations')}
        </span>
        <span className="text-[10px] font-semibold text-ink-soft">{t('common.itemCount', { count: cands.length })}</span>
      </div>
      {cands.length === 0 ? (
        <p className="text-[11px] text-ink-soft">{t('material.noEntities')}</p>
      ) : (
        <SquareCardGrid>
          {cands.map((c, index) => {
            const on = expandedKey === c.key;
            return (
              <Fragment key={c.key}>
                <DetailTile name={c.tileName ?? c.name} icon={c.icon} tileSubLabel={c.tileSubLabel} tileBadgeIcon={c.tileBadgeIcon} active={on} badge={c.badge}
                  title={c.name} onClick={() => onToggle(on ? null : c.key)} />
                {expandedCards && index === expandedRowEndIndex ? (
                  <div key={`${expandedKey}:expanded`} className="col-span-3">
                    {expandedCards}
                  </div>
                ) : null}
              </Fragment>
            );
          })}
        </SquareCardGrid>
      )}
    </section>
  );
}
