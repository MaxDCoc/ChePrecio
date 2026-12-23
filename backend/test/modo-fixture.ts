// Arma una página como las de MODO: los datos vienen en pedazos de texto y
// las condiciones largas aparte, señaladas con "$5a"
export function modoPage(
  changes: {
    promotion?: Record<string, unknown>;
    rules?: Record<string, unknown>;
    rows?: string[];
    terms?: string;
  } = {},
): string {
  const terms =
    changes.terms ?? '<p>Tope de <b>$25.000</b> por mes, año 2026</p>';
  const promo = {
    card: {
      content: {
        row: (changes.rows ?? ['ChangoMás', '20% de reintegro']).map(
          (text) => ({ text }),
        ),
      },
    },
    sections: {
      body: { contents: [{ description: '<p>Pagá&nbsp;con MODO</p>' }] },
      tyc: { contents: [{ description: '$5a' }] },
    },
    promotion: {
      id: 'promo-1',
      slug: 'changomas-noviembre26',
      title: 'ChangoMás',
      name: 'ChangoMás',
      description: null,
      short_description: '2611-ChangoMas-Presencial-Online-20off',
      calculated_status: 'running',
      days_of_week: 'LS',
      start_date: '2026-11-01',
      stop_date: '2026-12-31',
      payment_flow: 'instore,online,instore_nfc',
      ...changes.promotion,
    },
    trigger_params: {
      credit_list: ['visa', 'master'],
      debit_list: ['visa'],
      min_amount: 75000,
      cap_transaction: 0,
      cap_amount_period: 25000,
      cap_period: 'month',
      ...changes.rules,
    },
  };
  const length = Buffer.byteLength(terms).toString(16);
  const data = `1:["$","x",{"promotion":${JSON.stringify(promo)}}]\n5a:T${length},${terms}5b:["fin"]`;
  const middle = Math.floor(data.length / 2);
  return [data.slice(0, middle), data.slice(middle)]
    .map(
      (piece) =>
        `<script>self.__next_f.push(${JSON.stringify([1, piece]).replace(/</g, '\\u003c')})</script>`,
    )
    .join('');
}
