import { createContext, useReducer, useEffect } from 'react'

export const CartContext = createContext()

function cartReducer(state, action) {
  switch (action.type) {
    case 'ADD': {
      const existing = state.find(i => i.id === action.pizza.id)
      if (existing) return state.map(i => i.id === action.pizza.id ? { ...i, quantidade: i.quantidade + 1 } : i)
      return [...state, { ...action.pizza, quantidade: 1 }]
    }
    case 'REMOVE':
      return state.filter(i => i.id !== action.id)
    case 'UPDATE_QTY':
      return state.map(i => i.id === action.id ? { ...i, quantidade: action.qty } : i).filter(i => i.quantidade > 0)
    case 'CLEAR':
      return []
    default:
      return state
  }
}

export function CartProvider({ children }) {
  const [cart, dispatch] = useReducer(cartReducer, [], () => {
    try { return JSON.parse(localStorage.getItem('cart_ruim') || '[]') } catch { return [] }
  })

  useEffect(() => {
    localStorage.setItem('cart_ruim', JSON.stringify(cart))
  }, [cart])

  return <CartContext.Provider value={{ cart, dispatch }}>{children}</CartContext.Provider>
}
