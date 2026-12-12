import test from 'node:test';
import assert from 'node:assert/strict';
import {
  analyzeRecurringPatterns,
  scoreEquipmentRisk,
  summarizeRiskDistribution,
  buildRuleBasedRecommendations,
  generateRecommendations,
  RISK_SCORE_DISCLAIMER
} from '../src/utils/intelligenceEngine.js';
import {
  MAINTENANCE_CATEGORIES,
  MAINTENANCE_WORKFLOW_STATUSES,
  getHomeRouteForRole,
  isOpenComplaintStatus
} from '../src/utils/validators.js';

const SAMPLE_COMPLAINTS = [
  {
    id: 'c1',
    title: 'Water leakage under kitchen sink',
    description: 'Pipe joint leaking continuously',
    category: 'plumbing',
    status: 'submitted',
    apartment_id: 'apt-a101',
    apartment: { unit_number: 'A-101', block: 'Block A' },
    created_at: '2026-11-10T09:00:00Z'
  },
  {
    id: 'c2',
    title: 'Bathroom pipe water leakage',
    description: 'Seepage near wall valve',
    category: 'plumbing',
    status: 'in_progress',
    apartment_id: 'apt-a102',
    apartment: { unit_number: 'A-102', block: 'Block A' },
    created_at: '2026-11-12T10:30:00Z'
  },
  {
    id: 'c3',
    title: 'Water leakage again under sink',
    description: 'Same drain pipe dripping',
    category: 'plumbing',
    status: 'reopened',
    apartment_id: 'apt-a101',
    apartment: { unit_number: 'A-101', block: 'Block A' },
    created_at: '2026-11-15T14:15:00Z'
  },
  {
    id: 'c4',
    title: 'Corridor light flickering',
    description: 'LED panel flickers on 2nd floor',
    category: 'electrical',
    status: 'resolved',
    apartment_id: 'apt-b201',
    apartment: { unit_number: 'B-201', block: 'Block B' },
    created_at: '2026-11-18T11:00:00Z'
  }
];

test('role routing and complaint status/category configuration cover all 5-feature requirements', () => {
  assert.equal(getHomeRouteForRole('admin'), '/admin/dashboard');
  assert.equal(getHomeRouteForRole('staff'), '/staff/dashboard');
  assert.equal(getHomeRouteForRole('resident'), '/resident/dashboard');

  const categoryValues = MAINTENANCE_CATEGORIES.map((c) => c.value);
  for (const required of ['plumbing', 'electrical', 'cleaning', 'security', 'lift', 'water_supply', 'parking', 'other']) {
    assert.ok(categoryValues.includes(required), `Missing category: ${required}`);
  }

  const workflowStatuses = MAINTENANCE_WORKFLOW_STATUSES.map((s) => s.value);
  assert.deepEqual(workflowStatuses, [
    'submitted',
    'under_review',
    'assigned',
    'in_progress',
    'resolved',
    'reopened'
  ]);

  assert.equal(isOpenComplaintStatus('submitted'), true);
  assert.equal(isOpenComplaintStatus('reopened'), true);
  assert.equal(isOpenComplaintStatus('resolved'), false);
});

test('analyzeRecurringPatterns detects block, unit, and category clusters from real records', () => {
  const result = analyzeRecurringPatterns(SAMPLE_COMPLAINTS);

  assert.equal(result.totalAnalyzed, 4);
  assert.equal(result.categoryBreakdown[0].category, 'plumbing');
  assert.equal(result.categoryBreakdown[0].total, 3);

  const blockAAlert = result.alerts.find(
    (a) => a.scope === 'Building / Block' && a.block === 'Block A' && a.category === 'plumbing'
  );
  assert.ok(blockAAlert, 'Expected recurring Block A plumbing alert');
  assert.equal(blockAAlert.count, 3);
  assert.equal(blockAAlert.severity, 'high');

  const unitAlert = result.alerts.find(
    (a) => a.scope === 'Apartment Unit' && a.unitNumber === 'A-101'
  );
  assert.ok(unitAlert, 'Expected recurring Unit A-101 alert');
  assert.equal(unitAlert.count, 2);
});

test('analyzeRecurringPatterns respects date, category, and block filters', () => {
  const filtered = analyzeRecurringPatterns(SAMPLE_COMPLAINTS, {
    block: 'Block B',
    category: 'electrical'
  });

  assert.equal(filtered.totalAnalyzed, 1);
  assert.equal(filtered.alerts.length, 0);

  const dateFiltered = analyzeRecurringPatterns(SAMPLE_COMPLAINTS, {
    startDate: '2026-11-15',
    endDate: '2026-11-20'
  });
  assert.equal(dateFiltered.totalAnalyzed, 2);
});

test('scoreEquipmentRisk classifies overdue breakdown-prone equipment as high risk and reflects servicing updates', () => {
  const now = new Date('2026-12-01T00:00:00Z');

  const highRiskEquip = {
    id: 'eq-1',
    name: 'Main Plumbing Riser Stack',
    category: 'plumbing',
    block: 'Block A',
    last_serviced_at: '2026-05-01', // ~214 days ago vs 90 day interval
    service_interval_days: 90,
    breakdown_count: 3,
    status: 'needs_inspection'
  };

  const lowRiskEquip = {
    id: 'eq-2',
    name: 'Backup Diesel Generator',
    category: 'electrical',
    block: 'Block B',
    last_serviced_at: '2026-11-15',
    service_interval_days: 90,
    breakdown_count: 0,
    status: 'operational'
  };

  const scoredHigh = scoreEquipmentRisk(highRiskEquip, SAMPLE_COMPLAINTS, now);
  const scoredLow = scoreEquipmentRisk(lowRiskEquip, [], now);

  assert.equal(scoredHigh.riskLevel, 'high');
  assert.ok(scoredHigh.riskScore >= 65);
  assert.equal(scoredHigh.needsInspection, true);
  assert.ok(scoredHigh.reasons.length >= 3);
  assert.equal(scoredHigh.disclaimer, RISK_SCORE_DISCLAIMER);

  // Simulate logging a preventive service & marking operational
  const afterService = scoreEquipmentRisk(
    { ...highRiskEquip, last_serviced_at: '2026-11-30', status: 'operational', breakdown_count: 0 },
    [],
    now
  );
  assert.equal(afterService.riskLevel, 'low');
  assert.equal(afterService.needsInspection, false);

  assert.equal(scoredLow.riskLevel, 'low');
  assert.ok(scoredLow.riskScore < 35);
  assert.equal(scoredLow.needsInspection, false);

  const summary = summarizeRiskDistribution([scoredHigh, scoredLow]);
  assert.equal(summary.high, 1);
  assert.equal(summary.low, 1);
  assert.equal(summary.needsInspectionCount, 1);
});

test('buildRuleBasedRecommendations and generateRecommendations cleanly fall back to transparent rule-based engine without AI key', async () => {
  const now = new Date('2026-12-01T00:00:00Z');
  const patterns = analyzeRecurringPatterns(SAMPLE_COMPLAINTS);
  const scored = [
    scoreEquipmentRisk(
      {
        id: 'eq-1',
        name: 'Main Plumbing Riser Stack',
        category: 'plumbing',
        block: 'Block A',
        last_serviced_at: '2026-05-01',
        service_interval_days: 90,
        breakdown_count: 3,
        status: 'needs_inspection'
      },
      SAMPLE_COMPLAINTS,
      now
    )
  ];

  const recs = buildRuleBasedRecommendations({ patterns, scoredEquipment: scored });
  assert.ok(recs.length >= 1);
  assert.equal(recs[0].source_type, 'rule_based');
  assert.ok(Array.isArray(recs[0].corrective_actions) && recs[0].corrective_actions.length > 0);
  assert.ok(recs[0].reason.length > 10);

  const generated = await generateRecommendations({ patterns, scoredEquipment: scored });
  assert.equal(generated.engineMode, 'rule_based');
  assert.ok(generated.fallbackReason.includes('Rule-Based'));
  assert.ok(generated.candidates.length >= 1);
});
