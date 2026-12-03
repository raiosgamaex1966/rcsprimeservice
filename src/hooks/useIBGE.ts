import { useEffect, useState } from "react";

export type IBGEState = { id: number; sigla: string; nome: string };
export type IBGECity = { id: number; nome: string };

const stateCache: { current: IBGEState[] | null } = { current: null };
const cityCache = new Map<string, IBGECity[]>();

export function useIBGEStates() {
  const [states, setStates] = useState<IBGEState[]>(stateCache.current ?? []);
  const [loading, setLoading] = useState(!stateCache.current);

  useEffect(() => {
    if (stateCache.current) return;
    let abort = false;
    setLoading(true);
    fetch("https://servicodados.ibge.gov.br/api/v1/localidades/estados?orderBy=nome")
      .then((r) => r.json())
      .then((data: IBGEState[]) => {
        if (abort) return;
        stateCache.current = data;
        setStates(data);
      })
      .catch(() => {})
      .finally(() => !abort && setLoading(false));
    return () => {
      abort = true;
    };
  }, []);

  return { states, loading };
}

export function useIBGECities(uf: string) {
  const [cities, setCities] = useState<IBGECity[]>(uf ? cityCache.get(uf) ?? [] : []);
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    if (!uf) {
      setCities([]);
      return;
    }
    if (cityCache.has(uf)) {
      setCities(cityCache.get(uf)!);
      return;
    }
    let abort = false;
    setLoading(true);
    fetch(`https://servicodados.ibge.gov.br/api/v1/localidades/estados/${uf}/municipios?orderBy=nome`)
      .then((r) => r.json())
      .then((data: IBGECity[]) => {
        if (abort) return;
        cityCache.set(uf, data);
        setCities(data);
      })
      .catch(() => {})
      .finally(() => !abort && setLoading(false));
    return () => {
      abort = true;
    };
  }, [uf]);

  return { cities, loading };
}
