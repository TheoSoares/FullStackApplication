/*
 * Formulario de busca de servidores.
 *
 * Cada modo corresponde a um requisito funcional do enunciado (nome exato,
 * similaridade, cargo, UF, orgao e combinada). O modo so decide quais campos
 * aparecem: no envio, o componente entrega um objeto de filtros no mesmo
 * formato que buscarServidores() espera, e quem decide o que fazer com ele e
 * o componente pai.
 */

import { useLayoutEffect, useRef, useState } from 'react'
import { LIMITE_MAXIMO, UFS_VALIDAS, validarFiltros, prepararPadraoSimilar } from '../api/client.js'
import { orgaosDaSigla } from '../utils/orgaos.js'
import CampoOrgao from './CampoOrgao.jsx'
import './FormularioBusca.css'

const MODOS = [
  { id: 'nome', rotulo: 'Nome exato', campos: ['nome'] },
  { id: 'similar', rotulo: 'Similaridade', campos: ['similar', 'limite'] },
  { id: 'cargo', rotulo: 'Cargo', campos: ['cargo'] },
  { id: 'uf', rotulo: 'Estado (UF)', campos: ['uf'] },
  { id: 'orgao', rotulo: 'Órgão', campos: ['orgao'] },
  { id: 'sigla', rotulo: 'Sigla do órgão', campos: ['sigla'] },
  {
    id: 'combinada',
    rotulo: 'Busca combinada',
    campos: ['nome', 'cargo', 'uf', 'orgao']
  }
]

const VALORES_INICIAIS = {
  nome: '',
  similar: '',
  limite: String(LIMITE_MAXIMO),
  cargo: '',
  uf: '',
  orgao: '',
  sigla: '',
  /* Orgao escolhido na lista de sugestoes da sigla. Necessario quando a
     sigla e de mais de um orgao (ex.: CEFET) e o usuario escolheu qual. */
  siglaOrgao: ''
}

/* Texto de ajuda exibido abaixo de cada campo. */
const DICAS = {
  similar: 'Digite partes do nome, na ordem. Ex.: joao silva acha JOAO PEDRO DA SILVA. Acentos e maiúsculas não importam; % também funciona como curinga.',
  limite: `Quantidade máxima de nomes retornados (1 a ${LIMITE_MAXIMO}).`,
  orgao: 'Digite parte do nome ou a sigla e escolha na lista. Ex.: UFPEL, FURG, INSS',
  sigla: 'Ex.: UFPEL, UFRGS, IFSUL, CEFET-MG, INSS',
  combinada: 'Preencha dois ou mais campos para refinar a busca.'
}

/*
 * Texto que aparece embaixo do campo enquanto o usuario digita, mostrando
 * o que de fato vai ser buscado. Devolve null quando nao ha nada a dizer.
 */
function previaDoCampo(campo, valores) {
  if (campo === 'similar') {
    const padrao = prepararPadraoSimilar(valores.similar)
    return padrao.replace(/%/g, '').length >= 2 ? `Será buscado: ${padrao}` : null
  }

  if (campo === 'orgao') {
    const achados = orgaosDaSigla(valores.orgao)
    return achados.length === 1 ? `Sigla ${achados[0].sigla}: ${achados[0].orgao}` : null
  }

  if (campo === 'sigla') {
    if (valores.siglaOrgao) return `Órgão: ${valores.siglaOrgao}`
    const achados = orgaosDaSigla(valores.sigla)
    if (achados.length === 1) return `Órgão: ${achados[0].orgao}`
    if (achados.length > 1) return 'Essa sigla é usada por mais de um órgão. Escolha na lista.'
  }

  return null
}

/* Converte a sigla digitada no orgao que vai para a busca. */
function validarSigla(valores) {
  const texto = valores.sigla.trim()
  if (!texto) return { erro: 'Informe a sigla do órgão.' }
  if (valores.siglaOrgao) return { orgao: valores.siglaOrgao }

  const achados = orgaosDaSigla(texto)
  if (achados.length === 1) return { orgao: achados[0].orgao }
  if (achados.length > 1) {
    return { erro: 'Essa sigla é usada por mais de um órgão. Escolha um na lista de sugestões.' }
  }
  return { erro: 'Sigla não encontrada. Tente parte do nome na aba Órgão.' }
}

export default function FormularioBusca({ aoBuscar, carregando = false }) {
  const [modo, setModo] = useState('nome')
  const [valores, setValores] = useState(VALORES_INICIAIS)
  const [erros, setErros] = useState({})

  /* Posicao da barra que desliza sob a aba ativa. */
  const abasRef = useRef(null)
  const [indicador, setIndicador] = useState(null)

  /* useLayoutEffect mede antes da pintura: a barra nunca aparece um quadro
     no lugar errado. Remede quando a janela muda (as fontes podem trocar a
     largura das abas) e rola a aba ativa para dentro da vista no celular. */
  useLayoutEffect(() => {
    const lista = abasRef.current
    if (!lista) return undefined

    function medir() {
      const ativa = lista.querySelector('[aria-selected="true"]')
      if (!ativa) return
      setIndicador({ esquerda: ativa.offsetLeft, largura: ativa.offsetWidth })

      const fimAtiva = ativa.offsetLeft + ativa.offsetWidth
      if (ativa.offsetLeft < lista.scrollLeft || fimAtiva > lista.scrollLeft + lista.clientWidth) {
        lista.scrollTo({ left: ativa.offsetLeft - 16, behavior: 'smooth' })
      }
    }

    medir()
    document.fonts?.ready.then(medir)
    const observador = new ResizeObserver(medir)
    observador.observe(lista)
    return () => observador.disconnect()
  }, [modo])

  const camposVisiveis = MODOS.find((m) => m.id === modo).campos

  function trocarModo(novoModo) {
    setModo(novoModo)
    setErros({})
  }

  function atualizarCampo(evento) {
    const { name, value } = evento.target
    setValores((anteriores) => ({
      ...anteriores,
      [name]: value,
      /* Mexeu na sigla: a escolha anterior da lista deixa de valer. */
      ...(name === 'sigla' && { siglaOrgao: '' })
    }))

    /* Apaga o erro do campo assim que o usuario comeca a corrigir. */
    if (erros[name] || erros.geral) {
      setErros((anteriores) => ({ ...anteriores, [name]: undefined, geral: undefined }))
    }
  }

  /* Escolha feita na lista de sugestoes do campo de orgao ou de sigla. */
  function escolherOrgao(campo, item) {
    setValores((anteriores) =>
      campo === 'sigla'
        ? { ...anteriores, sigla: item.sigla, siglaOrgao: item.orgao }
        : { ...anteriores, orgao: item.orgao }
    )
    setErros((anteriores) => ({ ...anteriores, [campo]: undefined, geral: undefined }))
  }

  function limpar() {
    setValores(VALORES_INICIAIS)
    setErros({})
  }

  function enviar(evento) {
    evento.preventDefault()

    /* Somente os campos do modo atual vao para a busca: um valor digitado em
       outra aba nao deve filtrar o resultado sem o usuario perceber. */
    const filtros = {}
    for (const campo of camposVisiveis) {
      if (campo !== 'sigla') filtros[campo] = valores[campo]
    }

    /* A API nao conhece siglas: a aba Sigla vira um filtro de orgao com o
       nome completo, do jeito que esta gravado no banco. */
    if (modo === 'sigla') {
      const { orgao, erro } = validarSigla(valores)
      if (erro) {
        setErros({ sigla: erro })
        return
      }
      filtros.orgao = orgao
    }

    const encontrados = validarFiltros(filtros)
    if (Object.keys(encontrados).length > 0) {
      setErros(encontrados)
      return
    }

    aoBuscar(filtros)
  }

  function renderizarCampo(campo) {
    const id = `campo-${campo}`
    const idErro = `${id}-erro`
    const idDica = `${id}-dica`
    const erro = erros[campo]
    const previa = previaDoCampo(campo, valores)
    const idPrevia = `${id}-previa`

    const atributosComuns = {
      id,
      name: campo,
      value: valores[campo],
      onChange: atualizarCampo,
      disabled: carregando,
      'aria-invalid': Boolean(erro),
      'aria-describedby': [erro && idErro, previa && idPrevia, DICAS[campo] && idDica]
        .filter(Boolean)
        .join(' ') || undefined
    }

    let rotulo
    let controle

    switch (campo) {
      case 'nome':
        rotulo = 'Nome completo'
        controle = (
          <input {...atributosComuns} type="text" placeholder="Ex.: MARIA APARECIDA SILVA" autoComplete="off" />
        )
        break
      case 'similar':
        rotulo = 'Padrão do nome'
        controle = (
          <input {...atributosComuns} type="text" placeholder="%NOME%SOBRENOME%" autoComplete="off" />
        )
        break
      case 'limite':
        rotulo = 'Limite de resultados'
        controle = (
          <input {...atributosComuns} type="number" min="1" max={LIMITE_MAXIMO} step="1" inputMode="numeric" />
        )
        break
      case 'cargo':
        rotulo = 'Cargo / profissão'
        controle = (
          <input {...atributosComuns} type="text" placeholder="Ex.: PROFESSOR DO MAGISTERIO SUPERIOR" autoComplete="off" />
        )
        break
      case 'uf':
        rotulo = 'Estado (UF)'
        controle = (
          <select {...atributosComuns}>
            <option value="">Selecione…</option>
            {UFS_VALIDAS.map((sigla) => (
              <option key={sigla} value={sigla}>
                {sigla}
              </option>
            ))}
          </select>
        )
        break
      case 'orgao':
        rotulo = 'Instituição / órgão'
        controle = (
          <CampoOrgao
            {...atributosComuns}
            placeholder="Ex.: UNIVERSIDADE FEDERAL ou UFPEL"
            aoEscolher={(item) => escolherOrgao('orgao', item)}
          />
        )
        break
      case 'sigla':
        rotulo = 'Sigla do órgão'
        controle = (
          <CampoOrgao
            {...atributosComuns}
            placeholder="Ex.: UFPEL"
            aoEscolher={(item) => escolherOrgao('sigla', item)}
          />
        )
        break
      default:
        return null
    }

    return (
      <div key={campo} className={`campo campo--${campo}`}>
        <label htmlFor={id}>{rotulo}</label>
        {controle}
        {previa && (
          <small id={idPrevia} className="campo__previa" aria-live="polite">
            {previa}
          </small>
        )}
        {DICAS[campo] && (
          <small id={idDica} className="campo__dica">
            {DICAS[campo]}
          </small>
        )}
        {erro && (
          <small id={idErro} className="campo__erro" role="alert">
            {erro}
          </small>
        )}
      </div>
    )
  }

  return (
    <form className="formulario-busca" onSubmit={enviar} noValidate>
      <div
        ref={abasRef}
        className="formulario-busca__modos"
        role="tablist"
        aria-label="Tipo de busca"
      >
        {MODOS.map((m) => (
          <button
            key={m.id}
            type="button"
            role="tab"
            aria-selected={modo === m.id}
            className="formulario-busca__modo"
            onClick={() => trocarModo(m.id)}
            disabled={carregando}
          >
            {m.rotulo}
          </button>
        ))}
        {indicador && (
          <span
            className="formulario-busca__indicador"
            aria-hidden="true"
            style={{
              transform: `translateX(${indicador.esquerda}px)`,
              width: `${indicador.largura}px`
            }}
          />
        )}
      </div>

      {modo === 'combinada' && (
        <p className="formulario-busca__descricao">{DICAS.combinada}</p>
      )}

      <div className={`formulario-busca__campos formulario-busca__campos--${modo}`}>
        {camposVisiveis.map(renderizarCampo)}
      </div>

      {erros.geral && (
        <p className="formulario-busca__erro-geral" role="alert">
          {erros.geral}
        </p>
      )}

      <div className="formulario-busca__acoes">
        <button type="button" className="botao botao--secundario" onClick={limpar} disabled={carregando}>
          Limpar
        </button>
        <button type="submit" className="botao botao--primario" disabled={carregando}>
          {carregando ? 'Buscando…' : 'Buscar'}
        </button>
      </div>
    </form>
  )
}
