import { useState, useEffect } from "react";
import type { ApiAppointment } from "./calendar-data";
import { apiFetch } from "@/lib/api";
import { authHeaders } from "@/lib/auth-client";

interface BoardState {
  key: string;
  appointments: ApiAppointment[] | null;
  error: boolean;
}

export function useBoard(
  from: string,
  to: string,
  doctorId: string,
  revision: number,
) {
  const key = `${from}|${to}|${doctorId}|${revision}`;
  const [state, setState] = useState<BoardState>({
    key: "",
    appointments: null,
    error: false,
  });

  useEffect(() => {
    const controller = new AbortController();
    const params = new URLSearchParams({ from, to, pageSize: "500" });
    if (doctorId) params.set("doctorId", doctorId);

    async function load() {
      const items: ApiAppointment[] = [];
      for (let page = 1; ; page++) {
        params.set("page", String(page));
        const data = await apiFetch<{ items: ApiAppointment[]; total: number }>(
          `/api/appointments?${params.toString()}`,
          { headers: authHeaders(), signal: controller.signal },
        );
        items.push(...data.items);
        if (!data.items.length || items.length >= data.total) break;
      }
      return items;
    }

    load()
      .then((items) => {
        if (!controller.signal.aborted) {
          setState({ key, appointments: items, error: false });
        }
      })
      .catch(() => {
        if (!controller.signal.aborted) {
          setState({ key, appointments: null, error: true });
        }
      });

    return () => controller.abort();
  }, [key, from, to, doctorId, revision]);

  return {
    appointments: state.key === key ? state.appointments : null,
    error: state.key === key ? state.error : false,
  };
}
