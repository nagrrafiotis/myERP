import React from 'react'
import ReactDOM from 'react-dom/client'
import App from '@/App.jsx'
import '@/index.css'
import { isDemo } from '@/api/supabaseClient'
import { toast } from '@/components/ui/use-toast'

if (isDemo) {
  // The demo runs in a frame that blocks browser dialogs.
  window.confirm = () => true;
  window.alert = (text) => toast({ title: String(text) });
}

ReactDOM.createRoot(document.getElementById('root')).render(
  // <React.StrictMode>
  <App />
  // </React.StrictMode>,
)
