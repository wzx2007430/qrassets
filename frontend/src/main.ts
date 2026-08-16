import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import './style.css'

if (localStorage.getItem('qr-theme') === 'light') {
  document.documentElement.setAttribute('data-theme', 'light')
}

createApp(App).use(router).mount('#app')