// Team Legacy's ref logging. Production code leaves the default sink; tests replace it.
export interface RefLogEntry {
  label: string;
  event: "attach" | "detach";
  refs: number;
}

let sink: (entry: RefLogEntry) => void = (entry) => {
  console.debug(`[refs] ${entry.label} ${entry.event} (${entry.refs} refs)`);
};

export function setRefLogSink(next: (entry: RefLogEntry) => void): void {
  sink = next;
}

export function logRef(label: string, event: RefLogEntry["event"], refs: number): void {
  sink({ label, event, refs });
}
