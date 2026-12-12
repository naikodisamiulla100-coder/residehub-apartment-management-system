import { formatLabel } from './validators.js';

export const RISK_SCORE_DISCLAIMER =
  'Risk scores are statistical estimates calculated from historical complaint records, servicing dates, and logged breakdowns — they are not guaranteed failure predictions.';

const EQUIPMENT_KEYWORD_GROUPS = [
  { key: 'water_leak_pipe', label: 'Water Pipe / Leakage System', keywords: ['leak', 'leakage', 'pipe', 'seepage', 'tap', 'drain', 'plumbing'] },
  { key: 'lift_elevator', label: 'Lift / Elevator Assembly', keywords: ['lift', 'elevator', 'cabin', 'floor button', 'hoist'] },
  { key: 'water_pump_tank', label: 'Water Supply & Booster Pumps', keywords: ['pump', 'overhead tank', 'sump', 'pressure', 'no water', 'water supply'] },
  { key: 'electrical_backup', label: 'Electrical Panels & Backup Generator', keywords: ['generator', 'power', 'voltage', 'breaker', 'wiring', 'short circuit', 'blackout', 'light'] },
  { key: 'security_gate', label: 'Security Gate & CCTV System', keywords: ['cctv', 'camera', 'gate', 'boom', 'intercom', 'guard', 'lock'] },
  { key: 'parking_bay', label: 'Parking Area & EV / Lighting', keywords: ['parking', 'basement', 'slot', 'ev', 'vehicle'] }
];

function toDateObj(value) {
  if (!value) return null;
  const d = new Date(value.includes('T') ? value : `${value}T00:00:00`);
  return Number.isNaN(d.getTime()) ? null : d;
}

/**
 * Feature 3: Recurring Complaint Pattern Detection
 * Strictly derives all alerts, hotspots, and trends from stored maintenance_requests records.
 */
export function analyzeRecurringPatterns(requests = [], filters = {}) {
  const {
    startDate = '',
    endDate = '',
    category = 'all',
    block = 'all'
  } = filters;

  const startMs = startDate ? new Date(`${startDate}T00:00:00`).getTime() : null;
  const endMs = endDate ? new Date(`${endDate}T23:59:59.999`).getTime() : null;

  const filtered = requests.filter((req) => {
    const reqBlock = req.apartment?.block || 'Common Area';
    if (category !== 'all' && req.category !== category) return false;
    if (block !== 'all' && reqBlock !== block) return false;

    const createdMs = new Date(req.created_at).getTime();
    if (startMs && Number.isFinite(createdMs) && createdMs < startMs) return false;
    if (endMs && Number.isFinite(createdMs) && createdMs > endMs) return false;
    return true;
  });

  // 1. Category frequency
  const catMap = {};
  // 2. Building + Category clusters
  const blockCatMap = {};
  // 3. Unit + Category clusters
  const unitCatMap = {};
  // 4. Block total hotspot tracking
  const blockTotalMap = {};
  // 5. Equipment/facility keyword clusters
  const keywordMap = {};
  // 6. Monthly timeline buckets
  const monthMap = {};

  for (const req of filtered) {
    const reqBlock = req.apartment?.block || 'Common Area';
    const unitNum = req.apartment?.unit_number || null;
    const cat = req.category || 'other';
    const isResolved = req.status === 'resolved';

    // Category summary
    if (!catMap[cat]) {
      catMap[cat] = { category: cat, label: formatLabel(cat), total: 0, open: 0, resolved: 0 };
    }
    catMap[cat].total += 1;
    if (isResolved) catMap[cat].resolved += 1;
    else catMap[cat].open += 1;

    // Block summary
    if (!blockTotalMap[reqBlock]) {
      blockTotalMap[reqBlock] = { block: reqBlock, total: 0, open: 0, resolved: 0 };
    }
    blockTotalMap[reqBlock].total += 1;
    if (isResolved) blockTotalMap[reqBlock].resolved += 1;
    else blockTotalMap[reqBlock].open += 1;

    // Block + Category cluster
    const bcKey = `${reqBlock}::${cat}`;
    if (!blockCatMap[bcKey]) {
      blockCatMap[bcKey] = {
        key: bcKey,
        block: reqBlock,
        category: cat,
        categoryLabel: formatLabel(cat),
        count: 0,
        openCount: 0,
        latestAt: req.created_at,
        titles: []
      };
    }
    blockCatMap[bcKey].count += 1;
    if (!isResolved) blockCatMap[bcKey].openCount += 1;
    if (new Date(req.created_at) > new Date(blockCatMap[bcKey].latestAt)) {
      blockCatMap[bcKey].latestAt = req.created_at;
    }
    if (blockCatMap[bcKey].titles.length < 4) {
      blockCatMap[bcKey].titles.push(req.title);
    }

    // Unit + Category cluster
    if (req.apartment_id && unitNum) {
      const ucKey = `${req.apartment_id}::${cat}`;
      if (!unitCatMap[ucKey]) {
        unitCatMap[ucKey] = {
          key: ucKey,
          apartmentId: req.apartment_id,
          unitNumber: unitNum,
          block: reqBlock,
          category: cat,
          categoryLabel: formatLabel(cat),
          count: 0,
          latestAt: req.created_at
        };
      }
      unitCatMap[ucKey].count += 1;
      if (new Date(req.created_at) > new Date(unitCatMap[ucKey].latestAt)) {
        unitCatMap[ucKey].latestAt = req.created_at;
      }
    }

    // Equipment/Keyword matching
    const text = `${req.title || ''} ${req.description || ''}`.toLowerCase();
    for (const grp of EQUIPMENT_KEYWORD_GROUPS) {
      if (grp.keywords.some((kw) => text.includes(kw))) {
        const kwKey = `${reqBlock}::${grp.key}`;
        if (!keywordMap[kwKey]) {
          keywordMap[kwKey] = {
            key: kwKey,
            block: reqBlock,
            groupLabel: grp.label,
            category: cat,
            count: 0,
            latestAt: req.created_at
          };
        }
        keywordMap[kwKey].count += 1;
      }
    }

    // Monthly time trend
    const created = new Date(req.created_at);
    if (!Number.isNaN(created.getTime())) {
      const ym = `${created.getFullYear()}-${String(created.getMonth() + 1).padStart(2, '0')}`;
      if (!monthMap[ym]) {
        monthMap[ym] = {
          monthKey: ym,
          month: created.toLocaleDateString('en-US', { month: 'short', year: '2-digit' }),
          total: 0,
          resolved: 0,
          open: 0
        };
      }
      monthMap[ym].total += 1;
      if (isResolved) monthMap[ym].resolved += 1;
      else monthMap[ym].open += 1;
    }
  }

  const categoryBreakdown = Object.values(catMap).sort((a, b) => b.total - a.total);
  const blockList = Object.values(blockTotalMap).sort((a, b) => b.total - a.total);
  const avgBlockTotal =
    blockList.length > 0
      ? blockList.reduce((sum, b) => sum + b.total, 0) / blockList.length
      : 0;

  const blockHotspots = blockList.map((b) => ({
    ...b,
    isElevated: b.total >= 2 && b.total >= Math.max(2, avgBlockTotal * 1.15)
  }));

  const recurringByBlockCategory = Object.values(blockCatMap)
    .filter((item) => item.count >= 2)
    .sort((a, b) => b.count - a.count);

  const recurringByUnit = Object.values(unitCatMap)
    .filter((item) => item.count >= 2)
    .sort((a, b) => b.count - a.count);

  const recurringEquipmentKeywords = Object.values(keywordMap)
    .filter((item) => item.count >= 2)
    .sort((a, b) => b.count - a.count);

  const timelineTrend = Object.values(monthMap).sort((a, b) => a.monthKey.localeCompare(b.monthKey));

  // Build consolidated alerts
  const alerts = [];

  for (const item of recurringByBlockCategory) {
    alerts.push({
      id: `blk-${item.key}`,
      scope: 'Building / Block',
      severity: item.count >= 3 ? 'high' : 'medium',
      block: item.block,
      category: item.category,
      count: item.count,
      openCount: item.openCount,
      title: `Repeated ${item.categoryLabel} complaints in ${item.block}`,
      detail: `${item.count} ${item.categoryLabel.toLowerCase()} complaints logged in ${item.block} (${item.openCount} currently open).`,
      latestAt: item.latestAt
    });
  }

  for (const unit of recurringByUnit) {
    alerts.push({
      id: `unit-${unit.key}`,
      scope: 'Apartment Unit',
      severity: unit.count >= 3 ? 'high' : 'medium',
      block: unit.block,
      unitNumber: unit.unitNumber,
      category: unit.category,
      count: unit.count,
      title: `Repeated ${unit.categoryLabel} issues in Unit ${unit.unitNumber}`,
      detail: `Unit ${unit.unitNumber} (${unit.block}) reported ${unit.count} ${unit.categoryLabel.toLowerCase()} issues.`,
      latestAt: unit.latestAt
    });
  }

  for (const kw of recurringEquipmentKeywords) {
    // Only add keyword alert if not redundant with exact same block+category alert count
    const alreadyCovered = alerts.some(
      (a) => a.block === kw.block && a.category === kw.category && a.count >= kw.count
    );
    if (!alreadyCovered) {
      alerts.push({
        id: `kw-${kw.key}`,
        scope: 'Facility / Equipment Pattern',
        severity: kw.count >= 3 ? 'high' : 'medium',
        block: kw.block,
        category: kw.category,
        count: kw.count,
        title: `Recurring ${kw.groupLabel} reports in ${kw.block}`,
        detail: `${kw.count} complaints mention ${kw.groupLabel.toLowerCase()} symptoms in ${kw.block}.`,
        latestAt: kw.latestAt
      });
    }
  }

  alerts.sort((a, b) => b.count - a.count);

  const availableBlocks = Array.from(
    new Set(requests.map((r) => r.apartment?.block || 'Common Area'))
  ).sort();

  return {
    totalAnalyzed: filtered.length,
    categoryBreakdown,
    blockHotspots,
    recurringByBlockCategory,
    recurringByUnit,
    recurringEquipmentKeywords,
    timelineTrend,
    alerts,
    availableBlocks
  };
}

/**
 * Feature 4: Predictive Maintenance Risk Scoring
 * Transparent weighted formula over actual equipment maintenance records + historical complaints.
 */
export function scoreEquipmentRisk(equipment, complaints = [], nowDate = new Date()) {
  let score = 0;
  const reasons = [];

  const intervalDays = Math.max(1, Number(equipment.service_interval_days || 90));
  const lastServiced = toDateObj(equipment.last_serviced_at);
  let daysSinceService = null;

  if (!lastServiced) {
    score += 35;
    reasons.push('No servicing date has been recorded yet.');
  } else {
    daysSinceService = Math.max(
      0,
      Math.floor((nowDate.getTime() - lastServiced.getTime()) / (1000 * 60 * 60 * 24))
    );
    if (daysSinceService > intervalDays * 1.5) {
      score += 40;
      reasons.push(
        `Servicing severely overdue (${daysSinceService} days since last service vs ${intervalDays}-day schedule).`
      );
    } else if (daysSinceService > intervalDays) {
      score += 30;
      reasons.push(
        `Servicing overdue (${daysSinceService} days since last service vs ${intervalDays}-day schedule).`
      );
    } else if (daysSinceService >= intervalDays * 0.85) {
      score += 15;
      reasons.push(
        `Approaching scheduled maintenance window (${daysSinceService}/${intervalDays} days elapsed).`
      );
    }
  }

  const breakdowns = Number(equipment.breakdown_count || 0);
  if (breakdowns >= 3) {
    score += 30;
    reasons.push(`${breakdowns} historical breakdowns recorded.`);
  } else if (breakdowns === 2) {
    score += 22;
    reasons.push('2 previous breakdowns recorded.');
  } else if (breakdowns === 1) {
    score += 12;
    reasons.push('1 previous breakdown recorded.');
  }

  // Match related complaints by category + block (or name keyword match)
  const equipWords = String(equipment.name || '')
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .filter((w) => w.length >= 4);

  const matchedComplaints = complaints.filter((c) => {
    const cBlock = c.apartment?.block || 'Common Area';
    const sameCategory = c.category === equipment.category;
    const sameBlock = !equipment.block || cBlock.toLowerCase() === equipment.block.toLowerCase();
    const text = `${c.title || ''} ${c.description || ''}`.toLowerCase();
    const mentionsName = equipWords.some((w) => text.includes(w));
    return (sameCategory && sameBlock) || (mentionsName && sameBlock);
  });

  if (matchedComplaints.length > 0) {
    const complaintPoints = Math.min(25, matchedComplaints.length * 8);
    score += complaintPoints;
    const openMatches = matchedComplaints.filter((c) => !['resolved', 'rejected'].includes(c.status)).length;
    reasons.push(
      `${matchedComplaints.length} linked historical complaint(s) in ${equipment.block}${
        openMatches > 0 ? ` (${openMatches} currently open)` : ''
      }.`
    );
    if (openMatches > 0) {
      score += 8;
    }
  }

  if (equipment.status === 'out_of_service') {
    score += 20;
    reasons.push('Current equipment status is marked Out of Service.');
  } else if (equipment.status === 'needs_inspection') {
    score += 15;
    reasons.push('Flagged as Needs Inspection.');
  } else if (equipment.status === 'under_maintenance') {
    score += 10;
    reasons.push('Currently undergoing maintenance.');
  }

  const riskScore = Math.max(0, Math.min(100, Math.round(score)));
  const riskLevel = riskScore >= 65 ? 'high' : riskScore >= 35 ? 'medium' : 'low';
  const needsInspection = riskLevel === 'high' || equipment.status === 'needs_inspection' || (daysSinceService !== null && daysSinceService > intervalDays);

  if (reasons.length === 0) {
    reasons.push('Within normal servicing schedule with zero recent breakdowns or recurring complaints.');
  }

  return {
    ...equipment,
    riskScore,
    riskLevel,
    needsInspection,
    daysSinceService,
    matchedComplaintsCount: matchedComplaints.length,
    reasons,
    disclaimer: RISK_SCORE_DISCLAIMER
  };
}

export function summarizeRiskDistribution(scoredEquipment = []) {
  const high = scoredEquipment.filter((e) => e.riskLevel === 'high').length;
  const medium = scoredEquipment.filter((e) => e.riskLevel === 'medium').length;
  const low = scoredEquipment.filter((e) => e.riskLevel === 'low').length;
  const needsInspectionCount = scoredEquipment.filter((e) => e.needsInspection).length;

  return {
    high,
    medium,
    low,
    needsInspectionCount,
    chartData: [
      { level: 'High Risk', count: high, fill: '#dc2626' },
      { level: 'Medium Risk', count: medium, fill: '#f59e0b' },
      { level: 'Low Risk', count: low, fill: '#0d9488' }
    ]
  };
}

/**
 * Feature 5: AI-Powered Preventive Maintenance Recommendations
 * Builds deterministic rule-based recommendations from real DB patterns + equipment scores,
 * and optionally enhances actions/scheduling using VITE_GEMINI_API_KEY if configured.
 */
function defaultCorrectiveActionsForCategory(category, subjectLabel) {
  const map = {
    plumbing: [
      `Inspect the main water and drainage lines serving ${subjectLabel}.`,
      'Pressure-test joints, isolation valves, and riser seals for hairline leaks.',
      'Flush traps and monitor new complaint volume for 14 days post-inspection.'
    ],
    water_supply: [
      `Check booster pumps, pressure switches, and overhead tank valves in ${subjectLabel}.`,
      'Clean intake strainers and verify water flow consistency across peak hours.',
      'Schedule preventive seal replacement if pressure fluctuations persist.'
    ],
    lift: [
      `Schedule certified technician audit for lift controller, door sensors, and traction cables in ${subjectLabel}.`,
      'Test emergency alarm and backup battery auto-rescue unit.',
      'Log servicing record and monitor fault logs for 30 days.'
    ],
    electrical: [
      `Perform thermal inspection on distribution panels and breakers in ${subjectLabel}.`,
      'Verify earth leakage protection and backup generator transfer switch.',
      'Tighten high-load terminal lugs and update load logs.'
    ],
    security: [
      `Audit CCTV camera feeds, DVR storage, and gate controller in ${subjectLabel}.`,
      'Test access-control sensors and backup power UPS.',
      'Confirm guard desk escalation protocol.'
    ],
    parking: [
      `Inspect basement lighting circuits, markings, and drainage in ${subjectLabel}.`,
      'Verify EV charging bay breakers and ramp mirrors.'
    ],
    cleaning: [
      `Increase sanitation and waste-clearance frequency in ${subjectLabel}.`,
      'Inspect common-area bins and drainage grates.'
    ]
  };

  return (
    map[category] || [
      `Conduct a physical preventive inspection of ${subjectLabel}.`,
      'Verify safety compliance and repair worn components before breakdown.',
      'Monitor incoming complaints over the next 2 weeks.'
    ]
  );
}

export function buildRuleBasedRecommendations({ patterns, scoredEquipment = [] }) {
  const candidates = [];

  for (const equip of scoredEquipment) {
    if (equip.riskLevel === 'high' || equip.needsInspection) {
      candidates.push({
        title: `Preventive Inspection: ${equip.name}`,
        category: equip.category,
        block: equip.block,
        equipment_id: equip.id,
        source_type: 'rule_based',
        risk_score: equip.riskScore,
        risk_level: equip.riskLevel,
        reason: equip.reasons.join(' '),
        suggested_schedule:
          equip.riskLevel === 'high'
            ? 'Within 48 hours (High Risk Priority)'
            : 'Within 7 days (Scheduled Preventive Check)',
        corrective_actions: defaultCorrectiveActionsForCategory(equip.category, `${equip.name} (${equip.block})`)
      });
    }
  }

  for (const alert of patterns?.alerts || []) {
    // Avoid duplicating if we already added a high-risk equipment rec for same block+category
    const hasEquipRec = candidates.some(
      (c) => c.block === alert.block && c.category === alert.category
    );
    if (!hasEquipRec) {
      const approxScore = Math.min(95, 45 + alert.count * 12);
      candidates.push({
        title: alert.title,
        category: alert.category,
        block: alert.block,
        equipment_id: null,
        source_type: 'rule_based',
        risk_score: approxScore,
        risk_level: approxScore >= 65 ? 'high' : 'medium',
        reason: alert.detail,
        suggested_schedule:
          alert.severity === 'high'
            ? 'Within 72 hours (Recurring Issue Pattern)'
            : 'Next weekly maintenance cycle (Within 7 days)',
        corrective_actions: defaultCorrectiveActionsForCategory(
          alert.category,
          alert.unitNumber ? `Unit ${alert.unitNumber} (${alert.block})` : alert.block
        )
      });
    }
  }

  return candidates;
}

export async function generateRecommendations({ patterns, scoredEquipment = [] }) {
  const ruleBased = buildRuleBasedRecommendations({ patterns, scoredEquipment });
  if (ruleBased.length === 0) {
    return { candidates: [], engineMode: 'rule_based', fallbackReason: 'No recurring complaints or elevated-risk equipment detected yet.' };
  }

  const apiKey = import.meta.env?.VITE_GEMINI_API_KEY?.trim();
  if (!apiKey) {
    return {
      candidates: ruleBased,
      engineMode: 'rule_based',
      fallbackReason: 'VITE_GEMINI_API_KEY not configured — using transparent Rule-Based Engine.'
    };
  }

  try {
    const summaryPrompt = `You are a building maintenance engineering advisor.
Below are real detected maintenance patterns and equipment risk estimates from our apartment database.
For each item, refine the suggested_schedule and corrective_actions (3 concise actionable steps grounded strictly in the provided data).
Return ONLY valid JSON array matching the input order with fields: [{"index": number, "suggested_schedule": string, "corrective_actions": string[]}].

Items:
${JSON.stringify(
  ruleBased.map((item, idx) => ({
    index: idx,
    title: item.title,
    category: item.category,
    block: item.block,
    risk_score: item.risk_score,
    reason: item.reason
  }))
)}`;

    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey)}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: summaryPrompt }] }],
          generationConfig: { responseMimeType: 'application/json' }
        })
      }
    );

    if (!response.ok) {
      throw new Error(`Gemini API returned HTTP ${response.status}`);
    }

    const payload = await response.json();
    const rawText = payload?.candidates?.[0]?.content?.parts?.[0]?.text;
    const parsed = JSON.parse(rawText || '[]');

    const aiEnhanced = ruleBased.map((item, idx) => {
      const match = Array.isArray(parsed) ? parsed.find((p) => p.index === idx) : null;
      if (match && Array.isArray(match.corrective_actions) && match.corrective_actions.length > 0) {
        return {
          ...item,
          source_type: 'ai',
          suggested_schedule: match.suggested_schedule || item.suggested_schedule,
          corrective_actions: match.corrective_actions.slice(0, 4)
        };
      }
      return item;
    });

    return { candidates: aiEnhanced, engineMode: 'ai', fallbackReason: null };
  } catch (err) {
    return {
      candidates: ruleBased,
      engineMode: 'rule_based',
      fallbackReason: `AI API unavailable (${err.message}); using transparent Rule-Based Fallback.`
    };
  }
}
