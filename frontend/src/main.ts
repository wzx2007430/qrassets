import { createApp } from 'vue'
import App from './App.vue'
import router from './router'
import './style.css'
import { startAutoTheme } from './theme'
import { clickGuard } from './clickGuard'

startAutoTheme()

createApp(App).directive('click-guard', clickGuard).use(router).mount('#app')