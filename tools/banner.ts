// Gera docs/banner.svg, o banner do repositório, sem nenhuma dependência.
// Para rodar: node tools/banner.ts
//
// O desenho é determinístico: todo valor sorteado sai de um gerador com
// semente fixa, então o mesmo commit produz sempre o mesmo arquivo.

import { mkdirSync, writeFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

interface Paleta {
  readonly fundo: string;
  readonly grade: string;
  readonly acento: string;
  readonly texto: string;
  readonly secundario: string;
}

interface Ponto {
  readonly x: number;
  readonly y: number;
}

interface No {
  readonly centro: Ponto;
  readonly rotulo: string;
  readonly legenda: string;
}

const LARGURA = 1280;
const ALTURA = 640;
const SEMENTE = 20261208;
const FONTE = "Segoe UI, Helvetica Neue, Arial, sans-serif";

const PALETA: Paleta = {
  fundo: "#0A0F17",
  grade: "#141D2B",
  acento: "#3B82F6",
  texto: "#E6EDF3",
  secundario: "#8B9AA7",
};

const TEXTOS = {
  titulo: "no-surprise-operator",
  subtitulo: "Operador Kubernetes que não surpreende ninguém",
  legenda: "22 princípios, checklist de revisão, exemplos de CRD, RBAC e reconciliador",
  rodape: "github.com/Abner-Machado/no-surprise-operator",
  nota: "a segunda volta não muda nada",
} as const;

const LACO = {
  centro: { x: 952, y: 316 } as Ponto,
  raio: 148,
  raioNo: 52,
} as const;

function mulberry32(semente: number): () => number {
  let estado = semente >>> 0;
  return function proximo(): number {
    estado = (estado + 0x6d2b79f5) >>> 0;
    let t = estado;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function naCircunferencia(graus: number, raio: number): Ponto {
  const rad = (graus * Math.PI) / 180;
  return {
    x: LACO.centro.x + raio * Math.cos(rad),
    y: LACO.centro.y + raio * Math.sin(rad),
  };
}

function nos(): No[] {
  return [
    { centro: naCircunferencia(-90, LACO.raio), rotulo: "spec", legenda: "intenção" },
    { centro: naCircunferencia(30, LACO.raio), rotulo: "cluster", legenda: "estado real" },
    { centro: naCircunferencia(150, LACO.raio), rotulo: "status", legenda: "fato observado" },
  ];
}

function hexagonos(semente: number): string {
  const sorteia = mulberry32(semente);
  const formas: string[] = [];
  for (let i = 0; i < 26; i += 1) {
    const cx = 60 + sorteia() * (LARGURA - 120);
    const cy = 60 + sorteia() * (ALTURA - 120);
    const r = 9 + sorteia() * 13;
    const pontos: string[] = [];
    for (let k = 0; k < 6; k += 1) {
      const ang = (Math.PI / 3) * k - Math.PI / 2;
      pontos.push(`${(cx + r * Math.cos(ang)).toFixed(1)},${(cy + r * Math.sin(ang)).toFixed(1)}`);
    }
    const opacidade = (0.07 + sorteia() * 0.1).toFixed(3);
    formas.push(`<polygon points="${pontos.join(" ")}" fill="none" stroke="${PALETA.acento}" stroke-width="1.4" opacity="${opacidade}" />`);
  }
  return `<g>${formas.join("")}</g>`;
}

function grade(): string {
  const linhas: string[] = [];
  for (let x = 0; x <= LARGURA; x += 40) {
    linhas.push(`<line x1="${x}" y1="0" x2="${x}" y2="${ALTURA}" />`);
  }
  for (let y = 0; y <= ALTURA; y += 40) {
    linhas.push(`<line x1="0" y1="${y}" x2="${LARGURA}" y2="${y}" />`);
  }
  return `<g stroke="${PALETA.grade}" stroke-width="1" opacity="0.5">${linhas.join("")}</g>`;
}

function seta(ponta: Ponto, grausTangente: number, cor: string, opacidade: number): string {
  const tamanho = 13;
  const rad = (grausTangente * Math.PI) / 180;
  const base: Ponto = {
    x: ponta.x - tamanho * Math.cos(rad),
    y: ponta.y - tamanho * Math.sin(rad),
  };
  const normal = { x: -Math.sin(rad), y: Math.cos(rad) };
  const a = `${(base.x + normal.x * 6.5).toFixed(1)},${(base.y + normal.y * 6.5).toFixed(1)}`;
  const b = `${(base.x - normal.x * 6.5).toFixed(1)},${(base.y - normal.y * 6.5).toFixed(1)}`;
  return `<polygon points="${ponta.x.toFixed(1)},${ponta.y.toFixed(1)} ${a} ${b}" fill="${cor}" opacity="${opacidade}" />`;
}

function arco(deGraus: number, paraGraus: number, raio: number, cor: string, largura: number, opacidade: number): string {
  const folga = 26;
  const inicio = naCircunferencia(deGraus + folga, raio);
  const fim = naCircunferencia(paraGraus - folga, raio);
  const caminho = `<path d="M ${inicio.x.toFixed(1)} ${inicio.y.toFixed(1)} A ${raio} ${raio} 0 0 1 ${fim.x.toFixed(1)} ${fim.y.toFixed(1)}" fill="none" stroke="${cor}" stroke-width="${largura}" opacity="${opacidade}" stroke-linecap="round" />`;
  return `${caminho}\n  ${seta(fim, paraGraus - folga + 90, cor, opacidade)}`;
}

function desenhaLaco(): string {
  const partes: string[] = [];
  partes.push(arco(-90, 30, LACO.raio, PALETA.acento, 3.5, 0.95));
  partes.push(arco(30, 150, LACO.raio, PALETA.acento, 3.5, 0.95));
  partes.push(arco(150, 270, LACO.raio, PALETA.acento, 3.5, 0.95));
  partes.push(arco(-90, 30, LACO.raio - 26, PALETA.acento, 2, 0.28));
  partes.push(arco(30, 150, LACO.raio - 26, PALETA.acento, 2, 0.28));
  partes.push(arco(150, 270, LACO.raio - 26, PALETA.acento, 2, 0.28));

  for (const no of nos()) {
    partes.push(`<circle cx="${no.centro.x.toFixed(1)}" cy="${no.centro.y.toFixed(1)}" r="${LACO.raioNo}" fill="${PALETA.fundo}" stroke="${PALETA.acento}" stroke-width="2.5" />`);
    partes.push(`<text x="${no.centro.x.toFixed(1)}" y="${(no.centro.y + 1).toFixed(1)}" fill="${PALETA.texto}" font-family="${FONTE}" font-size="19" font-weight="600" text-anchor="middle">${no.rotulo}</text>`);
    partes.push(`<text x="${no.centro.x.toFixed(1)}" y="${(no.centro.y + 21).toFixed(1)}" fill="${PALETA.secundario}" font-family="${FONTE}" font-size="12" text-anchor="middle">${no.legenda}</text>`);
  }

  partes.push(`<text x="${LACO.centro.x}" y="${LACO.centro.y + LACO.raio + 92}" fill="${PALETA.secundario}" font-family="${FONTE}" font-size="16" text-anchor="middle">${TEXTOS.nota}</text>`);
  return partes.join("\n  ");
}

function blocoDeTexto(): string {
  return [
    `<text x="72" y="262" fill="${PALETA.texto}" font-family="${FONTE}" font-size="56" font-weight="700">${TEXTOS.titulo}</text>`,
    `<rect x="74" y="288" width="104" height="5" rx="2" fill="${PALETA.acento}" />`,
    `<text x="72" y="340" fill="${PALETA.texto}" font-family="${FONTE}" font-size="22">${TEXTOS.subtitulo}</text>`,
    `<text x="72" y="374" fill="${PALETA.secundario}" font-family="${FONTE}" font-size="16">${TEXTOS.legenda}</text>`,
    `<text x="72" y="566" fill="${PALETA.secundario}" font-family="${FONTE}" font-size="16" opacity="0.8">${TEXTOS.rodape}</text>`,
  ].join("\n  ");
}

function montaSvg(): string {
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${LARGURA}" height="${ALTURA}" viewBox="0 0 ${LARGURA} ${ALTURA}" role="img" aria-label="${TEXTOS.titulo}">
  <rect width="${LARGURA}" height="${ALTURA}" fill="${PALETA.fundo}" />
  ${grade()}
  ${hexagonos(SEMENTE)}
  ${blocoDeTexto()}
  ${desenhaLaco()}
</svg>
`;
}

function principal(): void {
  const aqui = dirname(fileURLToPath(import.meta.url));
  const docs = join(aqui, "..", "docs");
  mkdirSync(docs, { recursive: true });
  const alvo = join(docs, "banner.svg");
  writeFileSync(alvo, montaSvg(), "utf8");
  process.stdout.write(`gerado ${alvo}\n`);
}

principal();
