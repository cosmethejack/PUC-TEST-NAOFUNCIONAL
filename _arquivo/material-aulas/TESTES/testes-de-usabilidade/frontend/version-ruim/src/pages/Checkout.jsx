import { useState, useContext } from 'react'
import { useNavigate, useLocation } from 'react-router-dom'
import { CartContext } from '../CartContext'

const API = '/api'

export default function Checkout() {
  const { cart, dispatch } = useContext(CartContext)
  const navigate = useNavigate()
  const { state } = useLocation()
  const cupom = state?.cupom || ''

  const [form, setForm] = useState({
    nome: '', endereco: '', complemento: '', pagamento: '', cpf_nota: ''
  })
  const [errors, setErrors] = useState([])
  const [submitting, setSubmitting] = useState(false)

  const set = (field) => (e) => setForm(f => ({ ...f, [field]: e.target.value }))

  const validate = () => {
    const errs = []
    if (!form.nome.trim()) errs.push('Nome é obrigatório')
    if (!form.endereco.trim()) errs.push('Endereço é obrigatório')
    if (!form.pagamento) errs.push('Selecione a forma de pagamento')
    return errs
  }

  const submit = async (e) => {
    e.preventDefault()
    const errs = validate()
    if (errs.length) { setErrors(errs); return }
    setSubmitting(true)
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
      setErrors(['Erro ao processar pedido. Tente novamente.'])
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
        <h2>Finalizar Pedido</h2>

        {/* INTENTIONAL: all errors listed at top */}
        {errors.length > 0 && (
          <div className="form-errors">
            <ul>{errors.map((e, i) => <li key={i}>{e}</li>)}</ul>
          </div>
        )}

        <form onSubmit={submit} className="checkout-form">
          <div className="form-group">
            <label>Nome</label>
            <input type="text" value={form.nome} onChange={set('nome')} placeholder="Seu nome" />
          </div>
          <div className="form-group">
            <label>Endereço</label>
            <input type="text" value={form.endereco} onChange={set('endereco')} placeholder="Rua, número" />
          </div>
          <div className="form-group">
            {/* INTENTIONAL: label says only "Complemento", no hint about número */}
            <label>Complemento</label>
            <input type="text" value={form.complemento} onChange={set('complemento')} />
          </div>
          <div className="form-group">
            <label>Forma de pagamento</label>
            <div className="radio-group">
              {/* INTENTIONAL: Pix shows "sujeito à disponibilidade" */}
              {[
                { value: 'pix', label: 'Pix (sujeito à disponibilidade)' },
                { value: 'cartao', label: 'Cartão de Crédito/Débito' },
                { value: 'dinheiro', label: 'Dinheiro' },
              ].map(opt => (
                <label key={opt.value} className="radio-label">
                  <input type="radio" name="pagamento" value={opt.value} checked={form.pagamento === opt.value} onChange={set('pagamento')} />
                  {opt.label}
                </label>
              ))}
            </div>
          </div>
          <div className="form-group">
            <label>CPF na nota (opcional)</label>
            <input type="text" value={form.cpf_nota} onChange={set('cpf_nota')} placeholder="000.000.000-00" />
          </div>
          <button type="submit" className="btn-primary" disabled={submitting} style={{ width: '100%', marginTop: '1rem' }}>
            {submitting ? 'Processando...' : 'Confirmar Pedido'}
          </button>
        </form>
      </main>
    </div>
  )
}
