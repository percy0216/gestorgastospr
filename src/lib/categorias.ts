import { createContext, useContext } from 'react'
import { CATEGORIAS } from './gastos'

/** Las categorías de la persona, para no pasarlas por todas las pantallas. */
export const Categorias = createContext(CATEGORIAS)
export const useCategorias = () => useContext(Categorias)
