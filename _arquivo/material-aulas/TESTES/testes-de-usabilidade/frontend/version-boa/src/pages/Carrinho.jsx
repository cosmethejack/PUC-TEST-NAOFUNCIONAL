import { useContext, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CartContext } from '../CartContext'

export default function Carrinho() {
  const { cart, dispatch } = useContext(CartContext)
  const [cupom, setCupom] = useState('')
  const navigate = useNavigate()

  const subtotal = cart.reduce((sum, i) => sum + i.preco * i.quantidade, 0)

  return (
    <div>
      <header className="header">
        <h1>🍕 PizzaExpress</h1>
        <nav className="header-nav">
          <button onClick={() => navigate('/')}>← Cardápio</button>
        </nav>
      </header>
      <main className="container cart-page">
        <h2>Seu Carrinho</h2>
        {cart.length === 0 ? (
          <div style={{ textAlign: 'center', marginTop: '2rem' }}>
            <p>Seu carrinho está vazio.</p>
            <button className="btn-primary" onClick={() => navigate('/')}>Ver cardápio</button>
          </div>
        ) : (
          <>
            {cart.map(item => (
              <div key={item.id} className="cart-item">
                <div>
                  <strong>{item.nome}</strong>
                  <p style={{ margin: 0, color: '#666', fontSize: '0.85rem' }}>R$ {item.preco.toFixed(2)} cada</p>
                </div>
                <div className="qty-controls">
                  <button onClick={() => dispatch({ type: 'UPDATE_QTY', id: item.id, qty: item.quantidade - 1 })}>−</button>
                  <span>{item.quantidade}</span>
                  <button onClick={() => dispatch({ type: 'UPDATE_QTY', id: item.id, qty: item.quantidade + 1 })}>+</button>
                </div>
                <span>R$ {(item.preco * item.quantidade).toFixed(2)}</span>
                <button className="btn-remove" onClick={() => dispatch({ type: 'REMOVE', id: item.id })}>✕</button>
              </div>
            ))}

            {/* GOOD UX: coupon field prominent and labeled */}
            <div className="cupom-section">
              <label><strong>Tem um cupom? Aplique aqui</strong></label>
              <div style={{ display: 'flex', gap: '0.5rem', marginTop: '0.5rem' }}>
                <input
                  type="text"
                  value={cupom}
                  onChange={e => setCupom(e.target.value.toUpperCase())}
                  placeholder="ex: BEMVINDO10"
                  style={{ flex: 1 }}
                />
              </div>
            </div>

            <div className="cart-summary">
              <div className="summary-row"><span>Subtotal</span><span>R$ {subtotal.toFixed(2)}</span></div>
              <div className="summary-row"><span>Entrega</span><span style={{ color: 'green' }}>Grátis</span></div>
              <div className="summary-row total-row"><strong>Total</strong><strong>R$ {subtotal.toFixed(2)}</strong></div>
            </div>

            <button
              className="btn-primary"
              style={{ width: '100%', marginTop: '1rem' }}
              onClick={() => navigate('/checkout', { state: { cupom } })}
            >
              Continuar para entrega →
            </button>
          </>
        )}
      </main>
    </div>
  )
}
