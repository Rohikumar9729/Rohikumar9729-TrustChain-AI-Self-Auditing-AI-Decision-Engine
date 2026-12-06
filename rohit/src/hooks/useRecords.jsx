import { useCallback, useEffect, useState } from "react";
import { getRecord, listRecords } from "@/lib/server-fns-records";

export function useRecords(entityName, query = {}, options = { sort: "-created_date", limit: 100 }) {
  const key = JSON.stringify([entityName, query, options]);
  const [state, setState] = useState({ items: [], loading: true, error: null });

  const reload = useCallback(async () => {
    setState((current) => ({ ...current, loading: true }));
    try {
      const items = await listRecords({ data: { entity: entityName, query, options } });
      setState({ items, loading: false, error: null });
    } catch (error) {
      setState((current) => ({ ...current, loading: false, error }));
    }
  }, [key]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { ...state, reload };
}

export function useRecord(entityName, id) {
  const [state, setState] = useState({ record: null, loading: true, error: null });

  const reload = useCallback(async () => {
    if (!id) {
      setState({ record: null, loading: false, error: null });
      return;
    }
    setState((current) => ({ ...current, loading: true }));
    try {
      const record = await getRecord({ data: { entity: entityName, id } });
      setState({ record, loading: false, error: null });
    } catch (error) {
      setState((current) => ({ ...current, loading: false, error }));
    }
  }, [entityName, id]);

  useEffect(() => {
    reload();
  }, [reload]);

  return { ...state, reload };
}
