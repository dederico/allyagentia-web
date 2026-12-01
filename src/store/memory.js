const SURVEY_ID = "10000000-0000-4000-8000-000000000001";
const OPTIONS = [
  { id: "20000000-0000-4000-8000-000000000001", label: "Mariana Rodríguez", imageUrl: "/encuesta/assets/mariana-rodriguez-editorial.webp" },
  { id: "20000000-0000-4000-8000-000000000002", label: "Héctor García", imageUrl: "/encuesta/assets/hector-garcia-editorial.webp" },
  { id: "20000000-0000-4000-8000-000000000003", label: "Ninguna de las anteriores", imageUrl: null },
  { id: "20000000-0000-4000-8000-000000000004", label: "Aún no decido", imageUrl: null }
];

export class MemoryStore {
  constructor({ trafficThreshold = 20 } = {}) {
    this.kind = "memory";
    this.trafficThreshold = trafficThreshold;
    this.responses = new Map(OPTIONS.map((option) => [option.id, 0]));
    this.traffic = new Map();
  }

  async getCurrentSurvey() {
    return {
      id: SURVEY_ID,
      question: "Encuesta demostrativa: ¿a quién prefieres como opción para Nuevo León?",
      status: "active",
      startsAt: null,
      endsAt: null,
      demo: true,
      options: OPTIONS.map((option) => ({ ...option }))
    };
  }

  async incrementTraffic(source, day) {
    const key = `${day}|${source}`;
    this.traffic.set(key, (this.traffic.get(key) || 0) + 1);
  }

  async incrementResponse(surveyId, optionId) {
    if (surveyId !== SURVEY_ID || !this.responses.has(optionId)) return false;
    this.responses.set(optionId, this.responses.get(optionId) + 1);
    return true;
  }

  async getSummary() {
    const responseOptions = OPTIONS.map((option) => ({
      id: option.id,
      label: option.label,
      count: this.responses.get(option.id) || 0
    }));
    const totalResponses = responseOptions.reduce((sum, option) => sum + option.count, 0);
    const trafficRows = [...this.traffic.entries()].map(([key, count]) => {
      const [day, source] = key.split("|");
      return { day, source, count };
    });
    return buildSummary({
      responseOptions,
      trafficRows,
      totalResponses,
      threshold: this.trafficThreshold,
      demo: true
    });
  }

  async close() {}
}

export function buildSummary({ responseOptions, trafficRows, totalResponses, threshold, demo }) {
  const totalVisits = trafficRows.reduce((sum, row) => sum + Number(row.count), 0);
  const bySource = new Map();
  const byDay = new Map();
  for (const row of trafficRows) {
    bySource.set(row.source, (bySource.get(row.source) || 0) + Number(row.count));
    byDay.set(row.day, (byDay.get(row.day) || 0) + Number(row.count));
  }
  return {
    demo,
    threshold,
    totalVisits,
    totalResponses,
    responseOptions: responseOptions.map((option) => ({
      ...option,
      count: Number(option.count),
      percentage: totalResponses ? Number(((Number(option.count) / totalResponses) * 100).toFixed(1)) : 0
    })),
    trafficBySource: [...bySource.entries()]
      .filter(([, count]) => count >= threshold)
      .map(([source, count]) => ({ source, count }))
      .sort((a, b) => b.count - a.count),
    dailyTraffic: [...byDay.entries()]
      .filter(([, count]) => count >= threshold)
      .map(([day, count]) => ({ day, count }))
      .sort((a, b) => a.day.localeCompare(b.day))
  };
}
