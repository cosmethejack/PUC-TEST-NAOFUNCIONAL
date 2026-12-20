import { useContext, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { CartContext } from '../CartContext'

export default function Carrinho() {
  const { cart, dispatch } = useContext(CartContext)
  const [cupom, setCupom] = useState('')
  const navigate = useNavigate()

  const total = cart.reduce((sum, i) => sum + i.preco * i.quantidade, 0)

  return (
    <div>
      <header className="header">
        <h1>🍕 PizzaExpress</h1>
        <nav className="header-nav">
          <button onClick={() => navigate('/')}>Cardápio</button>
        </nav>
      </header>
      <main className="container cart-page">
        <h2>Carrinho</h2>
        {cart.length === 0 ? (
          <p>Seu carrinho está vazio. <button onClick={() => navigate('/')}>Ver cardápio</button></p>
        ) : (
          <>
            {cart.map(item => (
              <div key={item.id} className="cart-item">
                <span>{item.nome}</span>
                <input
                  type="number"
                  min="1"
                  value={item.quantidade}
                  onChange={e => dispatch({ type: 'UPDATE_QTY', id: item.id, qty: parseInt(e.target.value) || 1 })}
                  style={{ width: 50 }}
                />
                <span>R$ {(item.preco * item.quantidade).toFixed(2)}</span>
                <button onClick={() => dispatch({ type: 'REMOVE', id: item.id })}>Remover</button>
              </div>
            ))}
            <div className="cart-total">
              <strong>Total: R$ {total.toFixed(2)}</strong>
            </div>

            {/* INTENTIONAL UX ISSUE: coupon hidden in collapsed details */}
            <details style={{ marginTop: '1rem' }}>
              <summary>Opções avançadas</summary>
              <div style={{ marginTop: '0.5rem' }}>
                <label>Cupom de desconto</label>
                <input
                  type="text"
                  value={cupom}
                  onChange={e => setCupom(e.target.value)}
                  placeholder="Digite o cupom"
                  style={{ marginLeft: 8 }}
                />
              </div>
            </details>

            <button
              className="btn-primary"
              style={{ marginTop: '1.5rem', width: '100%' }}
              onClick={() => navigate('/checkout', { state: { cupom } })}
            >
              Prosseguir
            </button>
          </>
        )}
      </main>
    </div>
  )
}
