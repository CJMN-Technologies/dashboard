export interface Station {
  id: string;
  name: string;
  position: { x: number; y: number };
  currentOccupancy: number;
  predictedOccupancy: number;
  threshold: number;
  passengerBreakdown: {
    students: number;
    workers: number;
    other: number;
  };
}

export interface TimelineData {
  time: string;
  baseline: number;
  predicted: number;
  event?: string;
}

export interface Trigger {
  source: string;
  message: string;
  time: string;
  urgency: 'high' | 'medium' | 'low' | 'critical' | 'warning' | 'informational';
  sourceType?: 'mobile-app' | 'ground-staff' | 'system' | 'lgu' | 'institution' | 'pagasa';
  staffId?: string;
  context?: string;
}

export interface ActionCard {
  id: string;
  station: string;
  severity: 'urgent' | 'warning' | 'info';
  message: string;
  action: string;
  timeframe: string;
}

export const LRT2_STATIONS: Station[] = [
  {
    id: 'recto',
    name: 'Recto',
    position: { x: 50, y: 180 },
    currentOccupancy: 0,
    predictedOccupancy: 0,
    threshold: 100,
    passengerBreakdown: { students: 0, workers: 0, other: 0 }
  },
  {
    id: 'legarda',
    name: 'Legarda',
    position: { x: 120, y: 160 },
    currentOccupancy: 0,
    predictedOccupancy: 0,
    threshold: 100,
    passengerBreakdown: { students: 0, workers: 0, other: 0 }
  },
  {
    id: 'pureza',
    name: 'Pureza',
    position: { x: 190, y: 140 },
    currentOccupancy: 0,
    predictedOccupancy: 0,
    threshold: 100,
    passengerBreakdown: { students: 0, workers: 0, other: 0 }
  },
  {
    id: 'vmapa',
    name: 'V. Mapa',
    position: { x: 260, y: 120 },
    currentOccupancy: 0,
    predictedOccupancy: 0,
    threshold: 100,
    passengerBreakdown: { students: 0, workers: 0, other: 0 }
  },
  {
    id: 'jruiz',
    name: 'J. Ruiz',
    position: { x: 330, y: 100 },
    currentOccupancy: 0,
    predictedOccupancy: 0,
    threshold: 100,
    passengerBreakdown: { students: 0, workers: 0, other: 0 }
  },
  {
    id: 'gilmore',
    name: 'Gilmore',
    position: { x: 400, y: 90 },
    currentOccupancy: 0,
    predictedOccupancy: 0,
    threshold: 100,
    passengerBreakdown: { students: 0, workers: 0, other: 0 }
  },
  {
    id: 'bettygobelmonte',
    name: 'Betty Go-Belmonte',
    position: { x: 470, y: 85 },
    currentOccupancy: 0,
    predictedOccupancy: 0,
    threshold: 100,
    passengerBreakdown: { students: 0, workers: 0, other: 0 }
  },
  {
    id: 'cubao',
    name: 'Araneta Center-Cubao',
    position: { x: 540, y: 80 },
    currentOccupancy: 0,
    predictedOccupancy: 0,
    threshold: 100,
    passengerBreakdown: { students: 0, workers: 0, other: 0 }
  },
  {
    id: 'anonas',
    name: 'Anonas',
    position: { x: 610, y: 90 },
    currentOccupancy: 0,
    predictedOccupancy: 0,
    threshold: 100,
    passengerBreakdown: { students: 0, workers: 0, other: 0 }
  },
  {
    id: 'katipunan',
    name: 'Katipunan',
    position: { x: 680, y: 105 },
    currentOccupancy: 0,
    predictedOccupancy: 0,
    threshold: 100,
    passengerBreakdown: { students: 0, workers: 0, other: 0 }
  },
  {
    id: 'santolan',
    name: 'Santolan',
    position: { x: 750, y: 125 },
    currentOccupancy: 0,
    predictedOccupancy: 0,
    threshold: 100,
    passengerBreakdown: { students: 0, workers: 0, other: 0 }
  },
  {
    id: 'marikinapasig',
    name: 'Marikina-Pasig',
    position: { x: 820, y: 145 },
    currentOccupancy: 0,
    predictedOccupancy: 0,
    threshold: 100,
    passengerBreakdown: { students: 0, workers: 0, other: 0 }
  },
  {
    id: 'antipolo',
    name: 'Antipolo',
    position: { x: 890, y: 170 },
    currentOccupancy: 0,
    predictedOccupancy: 0,
    threshold: 100,
    passengerBreakdown: { students: 0, workers: 0, other: 0 }
  }
];

export const TIMELINE_DATA_12H: TimelineData[] = [];

export const TIMELINE_DATA_24H: TimelineData[] = [];

export const LIVE_TRIGGERS: Trigger[] = [];

export const ACTION_CARDS: ActionCard[] = [];

export const MODEL_ACCURACY = 0;
export const SYSTEM_STATUS: 'nominal' | 'warning' | 'critical' = 'nominal';