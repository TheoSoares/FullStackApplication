/*
 * Campo de texto com sugestoes de orgaos (autocompletar).
 *
 * Enquanto o usuario digita, aparece uma lista com sigla e nome completo.
 * Funciona com mouse e com teclado: setas andam pela lista, Enter escolhe e
 * Esc fecha. Os atributos role/aria-* fazem o leitor de tela anunciar a lista
 * como sugestoes do campo (padrao "combobox" da W3C).
 */

import { useId, useState } from 'react'
import { sugerirOrgaos } from '../utils/orgaos.js'
import './CampoOrgao.css'

export default function CampoOrgao({ aoEscolher, ...atributosInput }) {
  const [aberta, setAberta] = useState(false)
  const [ativa, setAtiva] = useState(-1)
  const idLista = useId()

  const sugestoes = aberta ? sugerirOrgaos(atributosInput.value) : []
  const mostrarLista = sugestoes.length > 0

  function escolher(item) {
    aoEscolher(item)
    setAberta(false)
    setAtiva(-1)
  }

  function digitar(evento) {
    atributosInput.onChange(evento)
    setAberta(true)
    setAtiva(-1)
  }

  function teclar(evento) {
    if (evento.key === 'ArrowDown') {
      evento.preventDefault()
      setAberta(true)
      setAtiva((atual) => Math.min(atual + 1, sugestoes.length - 1))
    } else if (evento.key === 'ArrowUp') {
      evento.preventDefault()
      setAtiva((atual) => Math.max(atual - 1, -1))
    } else if (evento.key === 'Enter' && mostrarLista && ativa >= 0) {
      /* Enter numa sugestao escolhe ela em vez de enviar o formulario. */
      evento.preventDefault()
      escolher(sugestoes[ativa])
    } else if (evento.key === 'Escape') {
      setAberta(false)
      setAtiva(-1)
    }
  }

  return (
    <div className="campo-orgao">
      <input
        {...atributosInput}
        type="text"
        autoComplete="off"
        role="combobox"
        aria-autocomplete="list"
        aria-expanded={mostrarLista}
        aria-controls={idLista}
        aria-activedescendant={ativa >= 0 ? `${idLista}-${ativa}` : undefined}
        onChange={digitar}
        onKeyDown={teclar}
        onFocus={() => setAberta(true)}
        /* O atraso deixa o clique na sugestao acontecer antes de fechar. */
        onBlur={() => setTimeout(() => setAberta(false), 120)}
      />

      {mostrarLista && (
        <ul id={idLista} className="campo-orgao__lista" role="listbox">
          {sugestoes.map((item, indice) => (
            <li
              key={`${item.sigla}-${item.orgao}`}
              id={`${idLista}-${indice}`}
              role="option"
              aria-selected={indice === ativa}
              className="campo-orgao__opcao"
              /* mousedown em vez de click: acontece antes do blur do input. */
              onMouseDown={(evento) => {
                evento.preventDefault()
                escolher(item)
              }}
              onMouseEnter={() => setAtiva(indice)}
            >
              <span className="campo-orgao__sigla">{item.sigla}</span>
              <span className="campo-orgao__nome">{item.orgao}</span>
            </li>
          ))}
        </ul>
      )}
    </div>
  )
}
