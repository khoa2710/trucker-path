export type Equipment = "VAN" | "REEFER" | "FLATBED";

export type DutyStatus = "OFF_DUTY" | "SLEEPER" | "DRIVING" | "ON_DUTY";

export type AlertKind =
  | "IDLE_LONG"
  | "DETENTION"
  | "MALFUNCTION"
  | "HOS_WARNING"
  | "DEADHEAD_DRIFT";

export type AlertSeverity = "LOW" | "MEDIUM" | "HIGH";

export interface LatLng {
  lat: number;
  lon: number;
}

export interface DriverPreferences {
  homeByFriday?: boolean;
  maxDaysOut?: number;
  shortHaulRadiusMi?: number;
  teamCapable?: boolean;
  sleeperSplit?: "7/3" | "8/2";
}

export type MobileStatus = "READY" | "ON_BREAK" | "OFF_DUTY" | "IN_TRANSIT";

export interface RankedCandidate {
  driverId: string;
  truckId: string;
  driverName: string;
  equipment: Equipment;
  deadheadMi: number;
  etaToPickupMin: number;
  hosFeasible: boolean;
  marginPerMile: number;
  rpm: number;
  cpm: number;
  variableCpm: number;
  netContributionUsd: number;
  totalMiles: number;
  contributionPerMile: number;
  totalScore: number;
  factors: ScoreFactors;
  why: string;
  warnings: string[];
  mobileStatus: MobileStatus;
  mobileStatusMinutesAgo: number | null;
}

export interface ScoreFactors {
  marginPerMile: number;
  deadhead: number;
  hosFit: number;
  homeTimeFit: number;
  proximity: number;
  tenure: number;
}

export interface CandidateRequest {
  loadId: string;
}
