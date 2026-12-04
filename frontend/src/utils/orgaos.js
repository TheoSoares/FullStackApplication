/*
 * Funcoes para achar um orgao pela sigla ou por parte do nome.
 *
 * Tudo roda no navegador, em cima da lista de siglasOrgaos.js: o usuario
 * digita "ufpel" e o front envia para a API o nome completo do orgao, do
 * jeito que esta gravado no banco.
 */

import { SIGLAS_ORGAOS } from '../data/siglasOrgaos.js'

/* "Fundação" -> "FUNDACAO". A base do governo e toda em maiusculas e sem
   acento, entao comparar desse jeito evita falhar por causa de um acento. */
export function removerAcentos(texto) {
  return String(texto ?? '')
    .normalize('NFD')
    .replace(/[̀-ͯ]/g, '')
    .toUpperCase()
}

/* "cefet-mg", "Cefet MG" e "CEFETMG" viram a mesma coisa: CEFETMG. */
export function normalizarSigla(texto) {
  return removerAcentos(texto).replace(/[^A-Z0-9]/g, '')
}

/* Todos os orgaos que usam esta sigla (a maioria tem um so). */
export function orgaosDaSigla(texto) {
  const sigla = normalizarSigla(texto)
  if (!sigla) return []
  return SIGLAS_ORGAOS.filter((item) => item.sigla === sigla)
}

/* Sigla de um orgao, para mostrar nos resultados. A primeira da lista e a
   mais conhecida (ex.: CEFETMG antes de CEFET). */
export function siglaDoOrgao(nomeOrgao) {
  if (!nomeOrgao) return null
  const alvo = removerAcentos(nomeOrgao).trim()
  const achados = SIGLAS_ORGAOS.filter((item) => item.orgao === alvo)
  /* Prefere a sigla que e unica (CEFETMG) a generica (CEFET). */
  const unica = achados.find((item) => orgaosDaSigla(item.sigla).length === 1)
  return (unica ?? achados[0])?.sigla ?? null
}

/*
 * Sugestoes para o autocompletar.
 *
 * Ordem: primeiro a sigla exata, depois siglas que comecam com o texto e por
 * ultimo os nomes que contem o texto. Assim "UFP" mostra UFPA, UFPB, UFPE...
 * e "PELOTAS" mostra a UFPEL.
 */
export function sugerirOrgaos(texto, maximo = 8) {
  const termo = removerAcentos(texto).trim()
  const sigla = normalizarSigla(texto)
  if (termo.length < 2) return []

  const pontuados = []
  for (const item of SIGLAS_ORGAOS) {
    let pontos = 0
    if (item.sigla === sigla) pontos = 3
    else if (sigla && item.sigla.startsWith(sigla)) pontos = 2
    else if (item.orgao.includes(termo)) pontos = 1
    if (pontos > 0) pontuados.push({ ...item, pontos })
  }

  pontuados.sort(
    (a, b) => b.pontos - a.pontos || a.sigla.length - b.sigla.length || a.sigla.localeCompare(b.sigla)
  )
  return pontuados.slice(0, maximo)
}

/*
 * Converte o que foi digitado no campo de orgao no texto que vai para a API.
 * Se for uma sigla conhecida de um orgao so, troca pelo nome completo; senao
 * manda o texto como esta (busca por parte do nome).
 */
export function resolverOrgao(texto) {
  const achados = orgaosDaSigla(texto)
  if (achados.length === 1) return achados[0].orgao
  return removerAcentos(texto).trim()
}
