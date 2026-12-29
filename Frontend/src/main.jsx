import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './styles/theme.css'
import './index.css'
import './styles/responsive.css'
import './styles/responsive-admin.css'
import './styles/responsive-student.css'
import './styles/responsive-learn.css'
import App from './App.jsx'
import {BrowserRouter} from 'react-router-dom'
import {ToastContainer} from "react-toastify"


createRoot(document.getElementById('root')).render(
  <BrowserRouter>
    <App />

    <ToastContainer
    position='bottom-right'
    autoClose={3000}
    hideProgressBar={false}
    newestOnTop={true}
    closeOnClick
    pauseOnHover
    draggable
    theme='colored'
    />
  </BrowserRouter>,
)
