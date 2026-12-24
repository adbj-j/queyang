import { flowToGs, flowUnitOf } from '../data/database';

/** 支持库存→供应周期推算的物质单位类型（电力/热量/生长度/星图距离不做库存周期）。 */
export type StockRunwayUnitKind = 'kg' | 'g' | 'kcal' | 'count';

export function stockRunwayUnitKind(materialId: string | undefined): StockRunwayUnitKind | null {
  const unit = flowUnitOf(materialId);
  return unit === 'kg' || unit === 'g' || unit === 'kcal' || unit === 'count' ? unit : null;
}

export function isValidStockAmount(value: unknown): value is number {
  return typeof value === 'number' && Number.isFinite(value) && value > 0;
}

export type StockRunwayStatus = 'ok' | 'no-stock' | 'no-consumption' | 'pending' | 'unsupported';

export interface MaterialStockRunwayInput {
  /** 画布物质节点 ID（用于匹配边的 source/target），区别于 materialId。 */
  nodeId: string;
  materialId: string;
  /** 库存总量，单位 = flowUnitWord(materialId)（如 kg、kcal、个）。 */
  stockAmount?: number;
  edges: readonly { id: string; source: string; target: string }[];
  traceEdges: Record<string, { value?: number; determined: boolean } | undefined>;
  /** 外部固定输出等实际流出速率（内部 gs），来自 BalanceEntry.externalOutput。 */
  externalOutputGs?: number;
  /** 求解中 / 画布已修改未重算 / 冲突 / 整体欠定时为 true。 */
  pending?: boolean;
}

export interface MaterialStockRunway {
  status: StockRunwayStatus;
  /** 该物质节点出边消耗速率合计（内部 gs/s）。 */
  consumptionGs: number;
  /** 图内生产者补给流入速率合计（内部 gs/s）。 */
  localInflowGs: number;
  /** 扣除本地补给后的净库存消耗速率 = max(0, consumption + externalOutput − localInflow)。 */
  netConsumptionGs: number;
  /** 可维持供应周期数；仅 status === 'ok' 时给出。 */
  cycles?: number;
}

/**
 * 库存能供应多少周期 = 库存总量 ÷ 每周期净消耗速率。
 * 注意不能用 BalanceEntry.net：外部输入刚好补上消耗时 net≈0，但库存仍在按消耗速率被消耗。
 * 周期换算用 canonical flowToGs：flowToGs(stockAmount) 与内部速率 netConsumptionGs 单位一致，
 * 比值即周期数（一周期 600 秒已在两端抵消），不受 flowDisplayValue 四舍五入影响。
 */
export function materialStockRunway(input: MaterialStockRunwayInput): MaterialStockRunway {
  const base = { consumptionGs: 0, localInflowGs: 0, netConsumptionGs: 0 };
  if (!stockRunwayUnitKind(input.materialId)) return { ...base, status: 'unsupported' };

  let consumptionGs = 0;
  let localInflowGs = 0;
  let undeterminedFlow = false;
  for (const edge of input.edges) {
    if (edge.source === edge.target) continue;
    if (edge.source !== input.nodeId && edge.target !== input.nodeId) continue;
    const trace = input.traceEdges[edge.id];
    if (!trace) continue;
    if (!trace.determined || typeof trace.value !== 'number' || !Number.isFinite(trace.value)) {
      undeterminedFlow = true;
      continue;
    }
    const flow = Math.max(0, trace.value);
    if (edge.source === input.nodeId) consumptionGs += flow;
    else localInflowGs += flow;
  }

  const externalOutputGs = Math.max(0, input.externalOutputGs ?? 0);
  const netConsumptionGs = Math.max(0, consumptionGs + externalOutputGs - localInflowGs);
  const computed = { consumptionGs, localInflowGs, netConsumptionGs };

  if (input.pending || undeterminedFlow) return { ...computed, status: 'pending' };
  if (!isValidStockAmount(input.stockAmount)) return { ...computed, status: 'no-stock' };
  if (netConsumptionGs <= 1e-9) return { ...computed, status: 'no-consumption' };

  const cycles = flowToGs(input.materialId, input.stockAmount) / netConsumptionGs;
  if (!Number.isFinite(cycles) || cycles <= 0) return { ...computed, status: 'no-consumption' };
  return { ...computed, status: 'ok', cycles };
}

/** 紧凑周期数值文本：大数取整，小数默认保留 1 位（详情面板可传 2 位）。 */
export function formatStockCycles(cycles: number, digits = 1): string {
  if (!Number.isFinite(cycles) || cycles < 0) return '—';
  return String(cycles >= 1000 ? Math.round(cycles) : Number(cycles.toFixed(digits)));
}
