import { useState, useContext } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { CartContext } from '../CartContext'

const API = '/api'

function Stepper({ step }) {
  const steps = ['Carrinho', 'Entrega', 'Pagamento', 'Confirmação']
  return (
    <div className="stepper">
      {steps.map((s, i) => (
        <div key={s} className={`step ${i < step ? 'done' : i === step ? 'active' : ''}`}>
          <div className="step-circle">{i < step ? '✓' : i + 1}</div>
          <span>{s}</span>
        </div>
      ))}
    </div>
  )
}

export default function Checkout() {
  const { cart, dispatch } = useContext(CartContext)
  const navigate = useNavigate()
  const { state } = useLocation()
  const cupom = state?.cupom || ''
  const [step, setStep] = useState(1)

  const [form, setForm] = useState({ nome: '', endereco: '', complemento: '', pagamento: '', cpf_nota: '' })
  const [fieldErrors, setFieldErrors] = useState({})
  const [submitting, setSubmitting] = useState(false)

  const set = (field) => (e) => setForm(f => ({ ...f, [field]: e.target.value }))

  const validateField = (field, value) => {
    if (field === 'nome' && !value.trim()) return 'Informe seu nome completo'
    if (field === 'endereco' && !value.trim()) return 'Informe a rua e número'
    if (field === 'pagamento' && !value) return 'Selecione a forma de pagamento'
    return null
  }

  const onBlur = (field) => () => {
    const err = validateField(field, form[field])
    setFieldErrors(fe => ({ ...fe, [field]: err }))
  }

  const submit = async (e) => {
    e.preventDefault()
    const errs = {}
    ;['nome', 'endereco', 'pagamento'].forEach(f => {
      const e = validateField(f, form[f])
      if (e) errs[f] = e
    })
    if (Object.keys(errs).length) { setFieldErrors(errs); return }
    setSubmitting(true)
    setStep(2)
    try {
      const res = await fetch(`${API}/orders`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          itens: cart.map(i => ({ pizza_id: i.id, quantidade: i.quantidade })),
          nome: form.nome,
          endereco: form.endereco,
          complemento: form.complemento,
          pagamento: form.pagamento,
          cpf_nota: form.cpf_nota || null,
          cupom: cupom || null,
        })
      })
      const data = await res.json()
      dispatch({ type: 'CLEAR' })
      navigate('/confirmacao', { state: { order: data } })
    } catch {
      setFieldErrors({ geral: 'Erro ao processar pedido. Tente novamente.' })
      setStep(1)
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div>
      <header className="header">
        <h1>🍕 PizzaExpress</h1>
      </header>
      <main className="container">
        <Stepper step={step} />
        <h2>Entrega e Pagamento</h2>

        {fieldErrors.geral && <div className="form-errors"><p>{fieldErrors.geral}</p></div>}

        <form onSubmit={submit} className="checkout-form">
          <div className="form-group">
            <label>Nome completo *</label>
            <input type="text" value={form.nome} onChange={set('nome')} onBlur={onBlur('nome')} placeholder="Seu nome completo" />
            {fieldErrors.nome && <span className="field-error">{fieldErrors.nome}</span>}
          </div>
          <div className="form-group">
            <label>Rua / Avenida *</label>
            <input type="text" value={form.endereco} onChange={set('endereco')} onBlur={onBlur('endereco')} placeholder="ex: Rua das Flores" />
            {fieldErrors.endereco && <span className="field-error">{fieldErrors.endereco}</span>}
          </div>
          <div className="form-group">
            {/* GOOD UX: clear label with example */}
            <label>Número e Complemento</label>
            <input type="text" value={form.complemento} onChange={set('complemento')} placeholder="ex: 42, Ap 3, Bloco B" />
          </div>
          <div className="form-group">
            <label>Forma de pagamento *</label>
            {/* GOOD UX: card-style options, Pix clearly accepted */}
            <div className="payment-options">
              {[
                { value: 'pix', label: 'Pix', icon: '⚡', desc: 'Aceito — aprovação imediata' },
                { value: 'cartao', label: 'Cartão', icon: '💳', desc: 'Crédito ou débito' },
                { value: 'dinheiro', label: 'Dinheiro', icon: '💵', desc: 'Troco disponível' },
              ].map(opt => (
                <label key={opt.value} className={`payment-option ${form.pagamento === opt.value ? 'selected' : ''}`}>
                  <input type="radio" name="pagamento" value={opt.value} checked={form.pagamento === opt.value} onChange={set('pagamento')} />
                  <span className="payment-icon">{opt.icon}</span>
                  <div>
                    <strong>{opt.label}</strong>
                    <small>{opt.desc}</small>
                  </div>
                  {form.pagamento === opt.value && <span className="payment-check">✓</span>}
                </label>
              ))}
            </div>
            {fieldErrors.pagamento && <span className="field-error">{fieldErrors.pagamento}</span>}
          </div>
          <div className="form-group">
            <label>CPF na nota (opcional)</label>
            <input type="text" value={form.cpf_nota} onChange={set('cpf_nota')} placeholder="000.000.000-00" />
          </div>
          <button type="submit" className="btn-primary" disabled={submitting} style={{ width: '100%', marginTop: '1rem' }}>
            {submitting ? 'Processando...' : 'Confirmar Pedido →'}
          </button>
        </form>
      </main>
    </div>
  )
}
