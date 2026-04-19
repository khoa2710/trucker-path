// FMCSA ELD event interfaces — per 49 CFR 395 Subpart B, Appendix A.

export enum EventType {
  DutyStatusChange = 1,
  IntermediateLog = 2,
  SpecialDriving = 3,
  Cert = 4,
  LoginLogout = 5,
  EnginePower = 6,
  MalfDiag = 7,
}

export enum EventRecordStatus {
  Active = 1,
  InactiveChanged = 2,
  InactiveChangeRequested = 3,
  InactiveChangeRejected = 4,
}

export enum EventRecordOrigin {
  AutoByELD = 1,
  DriverEntered = 2,
  EditByOtherUser = 3,
  AssumedFromUnidentified = 4,
}

export enum DutyStatusCode {
  OffDuty = 1,
  SleeperBerth = 2,
  Driving = 3,
  OnDutyNotDriving = 4,
}

export enum SpecialDrivingCode {
  Cleared = 0,
  PersonalConveyance = 1,
  YardMoves = 2,
}

export enum IntermediateLogCode {
  Conventional = 1,
  ReducedPrecision = 2,
}

export enum EnginePowerCode {
  PowerUp = 1,
  PowerUpReduced = 2,
  ShutDown = 3,
  ShutDownReduced = 4,
}

export enum LoginLogoutCode {
  Login = 1,
  Logout = 2,
}

export enum MalfDiagEventCode {
  MalfSet = 1,
  MalfCleared = 2,
  DiagSet = 3,
  DiagCleared = 4,
}

export type LatLonSentinel = "X" | "M" | "E";

export type MalfunctionCode = "P" | "E" | "T" | "L" | "R" | "S" | "O";
export type DiagnosticCode = "1" | "2" | "3" | "4" | "5" | "6";

export interface ELDEventRecord {
  eventSequenceId: string; // 1..4 hex chars
  eventRecordStatus: EventRecordStatus;
  eventRecordOrigin: EventRecordOrigin;
  eventType: EventType;
  eventCode: number;
  eventDate: string; // MMDDYY local home-terminal
  eventTime: string; // HHMMSS local home-terminal
  accumulatedVehicleMiles: number | null;
  elapsedEngineHours: number | null;
  eventLatitude: number | LatLonSentinel;
  eventLongitude: number | LatLonSentinel;
  distanceSinceLastValidCoords: 0 | 1 | 2 | 3 | 4 | 5 | 6;
  correspondingCmvOrderNumber: number;
  userOrderNumber: number;
  malfunctionIndicatorStatus: 0 | 1;
  dataDiagnosticEventIndicatorStatus: 0 | 1;
  eventDataCheckValue: string; // 2 hex
  lineDataCheckValue: string; // 2 hex
  malfDiagCode?: MalfunctionCode | DiagnosticCode | null;
}

export interface ELDUser {
  userId: number;
  firstName: string;
  lastName: string;
  username: string;
  licenseNumber: string;
  licenseState: string;
  cycleHome: number; // 1..8 enumerations per Appendix A
  isDriver: boolean;
}

export interface ELDCmv {
  cmvOrderNumber: number;
  powerUnitNo: string;
  vin: string;
}

export interface ELDFileHeader {
  eldRegistrationId: string;
  eldIdentifier: string;
  eldMakeId: string;
  carrierName: string;
  carrierUsdotNumber: string;
  multidayBasisUsed: 7 | 8;
  timeZoneOffsetFromUtc: number; // 4..11
  dstInUse: 0 | 1;
  fileGenerationDate: string; // MMDDYY
  fileGenerationTime: string; // HHMMSS
}
