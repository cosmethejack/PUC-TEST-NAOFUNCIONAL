import { useNavigate } from 'react-router-dom'

export default function Confirmacao() {
  const navigate = useNavigate()

  return (
    <div>
      <header className="header">
        <h1>🍕 PizzaExpress</h1>
      </header>
      <main className="container confirmation-page">
        {/* INTENTIONAL: no order number, no ETA, no details */}
        <h2>Pedido realizado com sucesso!</h2>
        <p>Obrigado pela preferência. Em breve seu pedido chegará.</p>
        <button className="btn-secondary" onClick={() => navigate('/')}>Voltar ao cardápio</button>
      </main>
    </div>
  )
}
