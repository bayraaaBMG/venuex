import { StrictMode, startTransition } from 'react'
import { createRoot } from 'react-dom/client'
import { createBrowserRouter } from 'react-router'
import { RouterProvider } from 'react-router/dom'
import './styles/fonts.css'
import './styles/base.css'
import { routes } from './app/routes'

// startTransition: анхны зураглалыг жижиг хэсгээр хийж, гар утсанд товшилт гацахаас сэргийлнэ.
startTransition(() =>
  createRoot(document.getElementById('root')!).render(
    <StrictMode>
      <RouterProvider router={createBrowserRouter(routes)} />
    </StrictMode>,
  ),
)
