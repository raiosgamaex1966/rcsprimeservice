import { useEffect, useState } from "react";

export type ViaCEPResult = {
  cep: string;
  logradouro: string;
  bairro: string;
  localidade: string;
  uf: string;
  erro?: boolean;
};

export function useViaCEP(rawCep: string, onResult: (r: ViaCEPResult | null) => void) {
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    const digits = rawCep.replace(/\D/g, "");
    if (digits.length !== 8) return;
    let abort = false;
    const t = setTimeout(() => {
      setLoading(true);
      fetch(`https://viacep.com.br/ws/${digits}/json/`)
        .then((r) => r.json())
        .then((data: ViaCEPResult) => {
          if (abort) return;
          if (data.erro) onResult(null);
          else onResult(data);
        })
        .catch(() => !abort && onResult(null))
        .finally(() => !abort && setLoading(false));
    }, 500);
    return () => {
      abort = true;
      clearTimeout(t);
    };
  }, [rawCep, onResult]);

  return { loading };
}
