import { useState, useEffect, useContext } from 'react'
import { useNavigate } from 'react-router-dom'
import { CartContext } from '../CartContext'

const API = '/api'

export default function Menu() {
  const [pizzas, setPizzas] = useState([])
  const [loading, setLoading] = useState(true)
  const { dispatch } = useContext(CartContext)
  const navigate = useNavigate()

  useEffect(() => {
    fetch(`${API}/pizzas`)
      .then(r => r.json())
      .then(data => { setPizzas(data); setLoading(false) })
      .catch(() => setLoading(false))
  }, [])

  const adicionar = (pizza) => {
    dispatch({ type: 'ADD', pizza })
    // Intentional: no feedback to user
  }

  return (
    <div>
      <header className="header">
        <h1>🍕 PizzaExpress</h1>
        <nav className="header-nav">
          <button onClick={() => navigate('/carrinho')}>Carrinho</button>
        </nav>
      </header>
      <main className="container">
        <h2>Cardápio</h2>
        {loading ? <p>Carregando...</p> : (
          <div className="pizza-grid">
            {pizzas.map(p => (
              <div key={p.id} className="pizza-card">
                <div className="pizza-emoji">🍕</div>
                <h3>{p.nome}</h3>
                <p className="pizza-desc">{p.descricao}</p>
                <div className="pizza-footer">
                  <span className="pizza-price">R$ {p.preco.toFixed(2)}</span>
                  <button onClick={() => adicionar(p)}>Adicionar</button>
                </div>
              </div>
            ))}
          </div>
        )}
      </main>
    </div>
  )
}
