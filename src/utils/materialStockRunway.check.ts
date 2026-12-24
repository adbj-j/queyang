// 库存 → 可维持供应周期 纯函数回归：
// 运行：node --import tsx src/utils/materialStockRunway.check.ts
import { flowToGs, flowUnitWord } from '../data/database';
import { formatStockCycles, materialStockRunway } from './materialStockRunway';

let failures = 0;
const check = (label: string, condition: boolean, detail?: unknown) => {
  if (!condition) failures += 1;
  console.log(`${condition ? '✅' : '❌'} ${label}${condition || detail == null ? '' : `\n   ${JSON.stringify(detail)}`}`);
};
const near = (actual: number | undefined, expected: number, eps = 1e-6) =>
  actual != null && Math.abs(actual - expected) <= eps;

// 用户场景：4 吨菌泥（4000 kg）+ 11 株夜菌蘑（每周期共耗 44 kg 菌泥）。
const slimeRatePerCycleKg = 44;
const slimeConsumptionGs = flowToGs('SlimeMold', slimeRatePerCycleKg);
const slimeEdges = [{ id: 'e-slime-shroom', source: 'm-slime', target: 'p-shroom' }];
const slimeTrace = { 'e-slime-shroom': { value: slimeConsumptionGs, determined: true } };

const basic = materialStockRunway({
  nodeId: 'm-slime',
  materialId: 'SlimeMold',
  stockAmount: 4000,
  edges: slimeEdges,
  traceEdges: slimeTrace,
});
check('4000 kg 菌泥 + 44 kg/周期 消耗 → 约 90.91 周期', basic.status === 'ok' && near(basic.cycles, 4000 / 44), basic);
check('单位词为 kg（与库存输入框一致）', flowUnitWord('SlimeMold') === 'kg', flowUnitWord('SlimeMold'));

// 图内其它生产者补给会抵消库存消耗：每周期消耗 44，本地补给 10 → 净消耗 34。
const credited = materialStockRunway({
  nodeId: 'm-slime',
  materialId: 'SlimeMold',
  stockAmount: 3400,
  edges: [
    ...slimeEdges,
    { id: 'e-local-supply', source: 'p-other-producer', target: 'm-slime' },
  ],
  traceEdges: {
    ...slimeTrace,
    'e-local-supply': { value: flowToGs('SlimeMold', 10), determined: true },
  },
});
check('扣除本地补给后按净消耗 34 kg/周期 计算（3400/34=100 周期）',
  credited.status === 'ok' && near(credited.cycles, 100), credited);

// 补给大于等于消耗 → 库存无净消耗，不会耗尽。
const sustainable = materialStockRunway({
  nodeId: 'm-slime',
  materialId: 'SlimeMold',
  stockAmount: 4000,
  edges: [
    ...slimeEdges,
    { id: 'e-local-supply', source: 'p-other-producer', target: 'm-slime' },
  ],
  traceEdges: {
    ...slimeTrace,
    'e-local-supply': { value: flowToGs('SlimeMold', 50), determined: true },
  },
});
check('补给 ≥ 消耗 → no-consumption', sustainable.status === 'no-consumption' && sustainable.netConsumptionGs === 0, sustainable);

// 外部固定输出也消耗库存（叠加在下游消耗上）。
const withExternalOut = materialStockRunway({
  nodeId: 'm-slime',
  materialId: 'SlimeMold',
  stockAmount: 4000,
  edges: slimeEdges,
  traceEdges: slimeTrace,
  externalOutputGs: flowToGs('SlimeMold', 6),
});
check('额外外部输出 6 kg/周期 → 按 50 kg/周期 净消耗计算（80 周期）',
  withExternalOut.status === 'ok' && near(withExternalOut.cycles, 80), withExternalOut);

// 非库存状态：未填库存 / 求解未完成 / 边欠定。
check('未填库存 → no-stock', materialStockRunway({
  nodeId: 'm-slime',
  materialId: 'SlimeMold', edges: slimeEdges, traceEdges: slimeTrace,
}).status === 'no-stock');
check('整体 pending → pending', materialStockRunway({
  nodeId: 'm-slime',
  materialId: 'SlimeMold', stockAmount: 4000, edges: slimeEdges, traceEdges: slimeTrace, pending: true,
}).status === 'pending');
check('相连边欠定 → pending（不误报无限或可撑周期）', materialStockRunway({
  nodeId: 'm-slime',
  materialId: 'SlimeMold', stockAmount: 4000, edges: slimeEdges,
  traceEdges: { 'e-slime-shroom': { determined: false } },
}).status === 'pending');
check('非法库存（0 / 负数 / NaN）→ no-stock', ([0, -5, Number.NaN] as const).every((bad) => materialStockRunway({
  nodeId: 'm-slime',
  materialId: 'SlimeMold', stockAmount: bad, edges: slimeEdges, traceEdges: slimeTrace,
}).status === 'no-stock'));

// 电力/热量不支持库存周期。
check('Heat / Power → unsupported', materialStockRunway({
  nodeId: 'm-slime',
  materialId: 'Heat', stockAmount: 100, edges: [], traceEdges: {},
}).status === 'unsupported' && materialStockRunway({
  nodeId: 'm-slime',
  materialId: 'Power', stockAmount: 100, edges: [], traceEdges: {},
}).status === 'unsupported');

// 食物 kcal 与计数物品 count 的单位一致性：stock ÷ flowDisplayValue(gs) 应与周期数公式吻合。
for (const [materialId, stock, perCycleAmount] of [
  ['Food', 250000, 1000],                 // 食物池 250000 kcal，每周期吃 1000 kcal
  ['CookedEgg', 12000, 320],              // 真食物 kcal
  ['MushroomSeed', 600, 5],               // 计件种子 count
] as const) {
  const gs = flowToGs(materialId, perCycleAmount);
  const result = materialStockRunway({
    nodeId: 'm',
    materialId,
    stockAmount: stock,
    edges: [{ id: 'e1', source: 'm', target: 'p' }],
    traceEdges: { e1: { value: gs, determined: true } },
  });
  check(`${materialId}（单位词 ${flowUnitWord(materialId)}）库存 ${stock} / 每周期 ${perCycleAmount} = ${stock / perCycleAmount} 周期`,
    result.status === 'ok' && near(result.cycles, stock / perCycleAmount, 1e-4), result);
}

check('formatStockCycles 紧凑格式', formatStockCycles(90.90909) === '90.9'
  && formatStockCycles(90.90909, 2) === '90.91'
  && formatStockCycles(1234.56) === '1235', formatStockCycles(90.90909));

if (failures > 0) {
  console.error(`materialStockRunway.check failed: ${failures}`);
  process.exit(1);
}
console.log('materialStockRunway.check passed');
