import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import './style.css'
import { startAutoTheme } from './theme'

startAutoTheme()

createApp(App).use(router).mount('#app')