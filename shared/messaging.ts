/**
 * Messaging channel definitions between extension components.
 */

export type MessageType =
  | "getSettings"
  | "applyPartialSettings"
  | "settingsUpdated"
  | "commandAction"
  | "requestSettingsSnapshot";

export interface BaseMessage {
  type: MessageType;
}

export interface GetSettingsMessage extends BaseMessage {
  type: "getSettings";
}

export interface ApplyPartialSettingsMessage extends BaseMessage {
  type: "applyPartialSettings";
  patch: Record<string, unknown>;
}

export interface SettingsUpdatedMessage extends BaseMessage {
  type: "settingsUpdated";
  settings: any; // circular import avoidance; cast at usage
}

export interface CommandActionMessage extends BaseMessage {
  type: "commandAction";
  action:
    | "increaseFont"
    | "decreaseFont"
    | "resetFont"
    | "cycleWidth"
    | "toggleCompact"
    | "toggleDistractions";
}

export interface RequestSettingsSnapshotMessage extends BaseMessage {
  type: "requestSettingsSnapshot";
}

export type AnyMessage =
  | GetSettingsMessage
  | ApplyPartialSettingsMessage
  | SettingsUpdatedMessage
  | CommandActionMessage
  | RequestSettingsSnapshotMessage;

/**
 * Helper type guard.
 */
export function isMessage(value: any): value is AnyMessage {
  return value && typeof value === "object" && typeof value.type === "string";
}
