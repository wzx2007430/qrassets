<template>
  <AdminShell>
    <div class="content-inner">
      <div class="page-header">
        <div>
          <h2>网站管理</h2>
          <p class="subtitle">管理网站标题、通知系统与查询页联系通知</p>
        </div>
        <button class="btn btn-ghost" @click="resetForm">重置</button>
      </div>

      <div v-if="!ready && !loadError" class="card settings-card state-card">
        <Spinner text="正在加载网站设置…" />
      </div>
      <div v-else-if="loadError" class="card settings-card state-card error-card">
        <p class="state-title">网站设置加载失败</p>
        <p class="state-desc">{{ loadError }}</p>
        <button class="btn btn-primary btn-sm" @click="reloadSettings">重试</button>
      </div>
      <template v-else>
        <div class="settings-layout">
          <div class="settings-main">
        <section class="card settings-card">
          <div class="section-title">
            <h3>网站信息</h3>
            <p>保存后，公开查询页会自动使用最新内容。</p>
          </div>
            <div class="settings-grid">
              <div class="field field-wide">
              <label class="field-label" for="site-title">网站标题</label>
              <input id="site-title" v-model="form.site_title" class="input" maxlength="60" placeholder="请输入网站标题" />
              </div>
            </div>
        </section>

        <section class="card settings-card">
          <div class="section-title">
            <h3>联系失主</h3>
            <p>配置查询页拾取者上报后联系失主的内容模板</p>
          </div>

          <!-- 概览：默认空白 + 配置按钮，点击后以弹窗形式向下进行 -->
          <div class="notify-overview">
            <div v-if="!hasConfiguredNotify" class="notify-empty">
              <p>尚未配置任何通知方式</p>
            </div>
            <div v-else class="notify-summary">
              <span v-if="form.enable_sms === '1' && form.contact_phone" class="notify-chip">短信 · {{ form.contact_phone }}</span>
              <span v-if="form.enable_email === '1' && form.contact_email" class="notify-chip">邮箱 · {{ form.contact_email }}</span>


            </div>
            <div class="notify-toolbar">
              <button class="btn btn-primary" @click="openNotifyModal">配置联系方式</button>
            </div>
          </div>
        </section>

        <section class="card settings-card">
          <div class="section-title">
            <h3>通知管理</h3>
          </div>
          <div class="notify-item-list">
            <div v-if="!notifyItemList.length" class="notify-empty">
              <p>尚未添加任何通知方式</p>
            </div>
            <div v-for="(item, index) in notifyItemList" :key="index" class="notify-item-card">
              <div class="notify-item-head">
                <span class="notify-type-chip" :class="item.type">{{ item.type === 'email' ? '邮箱' : 'WebHook' }}</span>
                <span class="notify-item-name">{{ item.name }}</span>
                <span class="notify-item-state" :class="{ on: item.enabled }">{{ item.enabled ? '启用' : '停用' }}</span>
                <div class="notify-item-tools">
                  <button class="btn btn-ghost btn-sm" @click="openEditNotifyItem(index)">修改</button>
                  <button class="btn btn-ghost btn-icon" title="删除该通知" @click="removeNotifyItem(index)">
                    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6" /><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2" /></svg>
                  </button>
                </div>
              </div>
              <p class="notify-item-summary">{{ notifyItemSummary(item) }}</p>
            </div>
          </div>
          <div class="notify-actions">
            <button class="btn" @click="openAddNotifyItem">添加通知</button>
          </div>
        </section>

        <section class="card settings-card">
          <div class="section-title">
            <h3>SMTP 网关</h3>
            <p>配置 SMTP 服务器后，邮箱通知与测试邮件会真实发送；未配置时仅生成预览。</p>
          </div>
          <div class="field">
            <div class="toggle-row">
              <ToggleSwitch :model-value="smtpOpen" @update:model-value="smtpOpen = $event" />
              <span class="toggle-text">{{ smtpOpen ? '收起配置' : '展开配置' }}</span>
            </div>
            <p class="field-hint">{{ smtpStatusText }}</p>
          </div>
          <div v-if="smtpOpen" class="smtp-panel">
            <div class="smtp-grid">
              <div class="field">
                <label class="field-label" for="smtp-host">SMTP 服务器</label>
                <input id="smtp-host" v-model="form.smtp_host" class="input" maxlength="200" placeholder="例如：smtp.example.com" />
              </div>
              <div class="field">
                <label class="field-label" for="smtp-port">端口</label>
                <input id="smtp-port" v-model="form.smtp_port" class="input" maxlength="5" placeholder="465" />
              </div>
              <div class="field">
                <label class="field-label" for="smtp-user">账号</label>
                <input id="smtp-user" v-model="form.smtp_user" class="input" maxlength="200" autocomplete="off" placeholder="例如：service@example.com" />
              </div>
              <div class="field">
                <label class="field-label" for="smtp-pass">密码</label>
                <input id="smtp-pass" v-model="form.smtp_pass" type="password" class="input" maxlength="500" autocomplete="new-password" :placeholder="form.smtp_pass_set ? '已设置，留空保持不变' : '未设置'" />
              </div>
              <div class="field">
                <label class="field-label" for="smtp-from">发件人</label>
                <input id="smtp-from" v-model="form.smtp_from" class="input" maxlength="300" placeholder="例如：名称 &lt;service@example.com&gt;" />
              </div>
              <div class="field">
                <label class="field-label">加密方式</label>
                <SelectDropdown :model-value="form.smtp_secure || '1'" :options="smtpSecureOptions" @update:model-value="form.smtp_secure = String($event)" />
              </div>
            </div>
            <p class="field-hint">SSL 用于 465 端口（全链路加密）；STARTTLS 用于 587 端口（先明文后升级加密）。</p>
          </div>
        </section>

        <section class="card settings-card">
          <div class="section-title">
            <h3>修改密码</h3>
            <p>修改后立即生效，后台登录与查询页“恢复已登记”均使用新密码。</p>
          </div>
          <div class="settings-grid compact-grid">
            <div class="field">
              <label class="field-label" for="old-password">当前密码</label>
              <input id="old-password" v-model="passForm.oldPassword" type="password" class="input" autocomplete="current-password" placeholder="请输入当前密码" />
            </div>
            <div class="field">
              <label class="field-label" for="new-password">新密码</label>
              <input id="new-password" v-model="passForm.newPassword" type="password" class="input" autocomplete="new-password" placeholder="8-72 个字符" />
            </div>
            <div class="field">
              <label class="field-label" for="confirm-password">确认新密码</label>
              <input id="confirm-password" v-model="passForm.confirmPassword" type="password" class="input" autocomplete="new-password" placeholder="再次输入新密码" />
            </div>
            <p v-if="passError" class="form-error">{{ passError }}</p>
          </div>
          <div class="settings-actions">
            <button class="btn btn-primary" :disabled="passSaving" @click="changePassword">
              {{ passSaving ? '修改中…' : '修改密码' }}
            </button>
          </div>
        </section>

          </div>
          <aside class="settings-aside">
            <section class="card settings-card">
              <div class="section-title">
                <h3>快捷保存</h3>
                <p>设置修改后需保存才会生效。</p>
              </div>
              <div class="save-hint">
                <span class="kbd-group"><span class="kbd-key">Ctrl</span><span class="kbd-plus">+</span><span class="kbd-key">S</span></span>
                <span>保存全部设置</span>
              </div>
              <p class="field-hint">「保存设置」按钮固定在页面右下角，Ctrl+S 与点击按钮效果一致。</p>
            </section>
            <section class="card settings-card">
              <div class="section-title">
                <h3>通知状态</h3>
                <p>各通知方式的当前配置情况。</p>
              </div>
              <ul class="status-list">
                <li class="status-row">
                  <span class="status-dot" :class="{ on: smsOn }"></span>
                  <span class="status-name">短信</span>
                  <span class="status-detail">{{ smsOn ? form.contact_phone : '未开启' }}</span>
                </li>
                <li class="status-row">
                  <span class="status-dot" :class="{ on: emailOn }"></span>
                  <span class="status-name">邮箱</span>
                  <span class="status-detail">{{ emailOn ? form.contact_email : '未开启' }}</span>
                </li>
                <li class="status-row">
                  <span class="status-dot" :class="{ on: webhookOn }"></span>
                  <span class="status-name">WebHook</span>
                  <span class="status-detail">{{ webhookOn ? webhookCount + ' 条已启用' : '未配置' }}</span>
                </li>
                <li class="status-row">
                  <span class="status-dot" :class="{ on: smtpOn }"></span>
                  <span class="status-name">SMTP 网关</span>
                  <span class="status-detail">{{ smtpOn ? form.smtp_host : '未配置' }}</span>
                </li>
              </ul>
            </section>
          </aside>
        </div>

        <div class="save-actions">
          <button class="btn btn-primary" :disabled="loading || !form.site_title.trim()" aria-keyshortcuts="Control+s" @click="saveSettings">
            {{ loading ? '保存中…' : '保存设置' }}
            <span class="kbd-group kbd-inline"><span class="kbd-key">Ctrl</span><span class="kbd-plus">+</span><span class="kbd-key">S</span></span>
          </button>
        </div>
      </template>
    </div>

    <!-- 通知配置弹窗：选择通知方式 → 下一步 → 具体配置 -->
    <div v-if="notifyOpen" class="modal-overlay" v-click-guard @click.self="closeNotifyModal">
      <div class="modal notify-modal">
        <div class="notify-modal-head">
          <h3>{{ modalTitle }}</h3>
          <button class="notify-modal-close" aria-label="关闭" @click="closeNotifyModal">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
          </button>
        </div>
        <div class="notify-modal-body">
          <!-- 步骤 1：选择通知方式 -->
          <div v-if="notifyStep === 'pick'" class="notify-pick">
            <p class="field-hint">选择要配置的通知方式：</p>
            <SelectDropdown v-model="notifyMethod" :options="notifyOptions" placeholder="选择通知方式" class="notify-select" />
            <div class="notify-modal-actions">
              <button class="btn btn-ghost" @click="closeNotifyModal">取消</button>
              <button class="btn btn-primary" :disabled="!notifyMethod" @click="enterNotifyConfig">下一步</button>
            </div>
          </div>

          <!-- 手机短信配置 -->
          <div v-else-if="notifyStep === 'sms'" class="notify-config">
            <div class="field">
              <label class="field-label">短信通知</label>
              <div class="toggle-row">
                <ToggleSwitch :model-value="form.enable_sms === '1'" @update:model-value="form.enable_sms = $event ? '1' : '0'" />
                <span class="toggle-text">{{ form.enable_sms === '1' ? '开启' : '关闭' }}</span>
              </div>
              <p class="field-hint">关闭后查询页不显示“短信联系失主”按钮。</p>
            </div>
            <div class="field">
              <label class="field-label" for="contact-phone">接收短信手机号</label>
              <input id="contact-phone" v-model="form.contact_phone" class="input" maxlength="30" placeholder="例如：13800000000" />
            </div>
            <div class="field">
              <label class="field-label" for="sms-template">短信内容模板</label>
              <textarea id="sms-template" v-model="form.notify_sms_template" class="input textarea" rows="4" placeholder="输入短信内容，支持占位符" />
            </div>
            <PlaceholderNotes />
            <p class="field-hint gateway-hint">当前未配置短信网关，仅生成内容用于预览，不会实际发送。</p>
            <div v-if="previewResult" class="preview-result">
              <p v-if="previewResult.subject" class="preview-subject">主题：{{ previewResult.subject }}</p>
              <p v-if="previewResult.note" class="preview-note">{{ previewResult.note }}</p>
              <div v-if="previewResult.html" class="preview-html" v-html="previewResult.text"></div>
              <p v-else class="preview-text">{{ previewResult.text }}</p>
            </div>
            <div class="notify-modal-actions">
              <button class="btn btn-ghost" @click="notifyStep = 'pick'">上一步</button>
              <button class="btn" :disabled="testingSms" @click="testSms">{{ testingSms ? '生成中…' : '测试预览' }}</button>
              <button class="btn btn-primary" :disabled="loading" @click="saveNotifyConfig">保存</button>
            </div>
          </div>

          <!-- 邮箱配置 -->
          <div v-else-if="notifyStep === 'email'" class="notify-config">
            <div class="field">
              <label class="field-label">邮箱通知</label>
              <div class="toggle-row">
                <ToggleSwitch :model-value="form.enable_email === '1'" @update:model-value="form.enable_email = $event ? '1' : '0'" />
                <span class="toggle-text">{{ form.enable_email === '1' ? '开启' : '关闭' }}</span>
              </div>
              <p class="field-hint">关闭后查询页不显示“邮件联系失主”按钮。</p>
            </div>
            <div class="field">
              <label class="field-label" for="contact-email">通知邮箱</label>
              <input id="contact-email" v-model="form.contact_email" class="input" type="email" maxlength="120" placeholder="例如：service@example.com" />
            </div>
            <div class="field">
              <label class="field-label" for="email-subject">邮件主题</label>
              <input id="email-subject" v-model="form.notify_email_subject" class="input" maxlength="200" placeholder="例如：物品遗落，请联系我" />
            </div>
            <div class="field">
              <label class="field-label" for="email-template">邮件内容模板</label>
              <textarea id="email-template" v-model="form.notify_email_template" class="input textarea code" rows="5" placeholder="输入邮件内容，支持占位符" />
            </div>
            <div class="field">
              <label class="field-label">HTML 邮件</label>
              <div class="toggle-row">
                <ToggleSwitch :model-value="form.notify_email_html === '1'" @update:model-value="form.notify_email_html = $event ? '1' : '0'" />
                <span class="toggle-text">{{ form.notify_email_html === '1' ? '开启' : '关闭' }}</span>
              </div>
              <p class="field-hint">开启后模板按 HTML 邮件发送，可使用 &lt;b&gt;、&lt;br&gt;、&lt;table&gt; 等标签；关闭时按纯文本发送。</p>
            </div>
            <PlaceholderNotes />
            <p class="field-hint gateway-hint">{{ smtpStatusText }}</p>
            <div v-if="previewResult" class="preview-result">
              <p v-if="previewResult.subject" class="preview-subject">主题：{{ previewResult.subject }}</p>
              <p v-if="previewResult.note" class="preview-note">{{ previewResult.note }}</p>
              <div v-if="previewResult.html" class="preview-html" v-html="previewResult.text"></div>
              <p v-else class="preview-text">{{ previewResult.text }}</p>
            </div>
            <div class="notify-modal-actions">
              <button class="btn btn-ghost" @click="notifyStep = 'pick'">上一步</button>
              <button class="btn" :disabled="testingEmail" @click="testEmail(false)">{{ testingEmail ? '生成中…' : '测试预览' }}</button>
              <button class="btn" :disabled="testingEmail" @click="testEmail(true)">{{ testingEmail ? '发送中…' : '发送测试邮件' }}</button>
              <button class="btn btn-primary" :disabled="loading" @click="saveNotifyConfig">保存</button>
            </div>
          </div>

        </div>
      </div>
    </div>
    <!-- 通知方式编辑弹窗：添加 / 修改通知管理中的通知项 -->
    <div v-if="notifyEditOpen" class="modal-overlay" v-click-guard @click.self="closeNotifyItemEditor">
      <div class="modal notify-modal">
        <div class="notify-modal-head">
          <h3>{{ editingNotifyItemIndex >= 0 ? '修改通知方式' : '添加通知方式' }}</h3>
          <button class="notify-modal-close" aria-label="关闭" @click="closeNotifyItemEditor">
            <svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
          </button>
        </div>
        <div class="notify-modal-body">
          <div class="field">
            <label class="field-label" for="notify-item-name">备注名称 <span class="required-mark">*</span></label>
            <input id="notify-item-name" v-model="notifyItemDraft.name" class="input" maxlength="50" placeholder="例如：失主邮件通知、服务器告警群" />
            <p class="field-hint">必填，用于区分不同通知；同一类型可添加多条。</p>
          </div>
          <div class="notify-item-row">
            <div class="field">
              <label class="field-label">通知类型</label>
              <SelectDropdown :model-value="notifyItemDraft.type" :options="notifyTypeOptions" @update:model-value="notifyItemDraft.type = $event as 'email' | 'webhook'" class="notify-select" />
            </div>
            <div class="field">
              <label class="field-label">启用</label>
              <div class="toggle-row">
                <ToggleSwitch v-model="notifyItemDraft.enabled" />
                <span class="toggle-text">{{ notifyItemDraft.enabled ? '启用' : '停用' }}</span>
              </div>
              <p class="field-hint">停用后保存仍保留配置，但不会发送通知。</p>
            </div>
          </div>

          <template v-if="notifyItemDraft.type === 'email'">
            <div class="field">
              <label class="field-label" for="notify-item-email-subject">邮件主题</label>
              <input id="notify-item-email-subject" v-model="notifyItemDraft.subject" class="input" maxlength="200" placeholder="例如：物品遗落，请联系我" />
            </div>
            <div class="field">
              <label class="field-label" for="notify-item-email-template">邮件内容模板 <span class="required-mark">*</span></label>
              <textarea id="notify-item-email-template" v-model="notifyItemDraft.template" class="input textarea code" rows="5" placeholder="输入邮件内容，支持占位符" />
            </div>
            <div class="field">
              <label class="field-label">HTML 邮件</label>
              <div class="toggle-row">
                <ToggleSwitch :model-value="notifyItemDraft.html === true" @update:model-value="notifyItemDraft.html = $event" />
                <span class="toggle-text">{{ notifyItemDraft.html ? '开启' : '关闭' }}</span>
              </div>
              <p class="field-hint">开启后邮件内容模板按 HTML 渲染发送。</p>
            </div>
            <PlaceholderNotes />
            <div v-if="notifyItemPreview" class="preview-result">
              <p v-if="notifyItemPreview.subject" class="preview-subject">主题：{{ notifyItemPreview.subject }}</p>
              <p v-if="notifyItemPreview.note" class="preview-note">{{ notifyItemPreview.note }}</p>
              <div v-if="notifyItemPreview.html" class="preview-html" v-html="notifyItemPreview.text"></div>
              <p v-else class="preview-text">{{ notifyItemPreview.text }}</p>
            </div>
            <div class="notify-modal-actions">
              <button class="btn" :disabled="notifyItemTesting" @click="testNotifyItemEmail(false)">{{ notifyItemTesting ? '生成中…' : '测试预览' }}</button>
              <button class="btn" :disabled="notifyItemTesting" @click="testNotifyItemEmail(true)">{{ notifyItemTesting ? '发送中…' : '发送测试邮件' }}</button>
            </div>
          </template>

          <template v-else>
            <div class="field">
              <label class="field-label" for="notify-item-webhook-url">Post URL <span class="required-mark">*</span></label>
              <input id="notify-item-webhook-url" v-model="notifyItemDraft.url" class="input" maxlength="500" placeholder="https://example.com/hook" />
              <p class="field-hint">支持 http(s) 地址；服务器会校验格式并拦截内网地址。</p>
            </div>
            <div class="webhook-row">
              <div class="field">
                <label class="field-label">HTTP 方法</label>
                <SelectDropdown :model-value="notifyItemDraft.method || 'POST'" :options="methodOptions" @update:model-value="notifyItemDraft.method = String($event)" class="notify-select" />
              </div>
              <div class="field">
                <label class="field-label">请求体类型</label>
                <SelectDropdown :model-value="notifyItemDraft.contentType || 'application/json'" :options="contentTypeOptions" @update:model-value="notifyItemDraft.contentType = String($event)" class="notify-select" />
              </div>
            </div>
            <div class="field">
              <label class="field-label" for="notify-item-webhook-body">请求体模板</label>
              <textarea id="notify-item-webhook-body" v-model="notifyItemDraft.body" class="input textarea code" rows="5" :placeholder="webhookBodyPlaceholder" :disabled="notifyItemDraft.method === 'GET'" />
              <p class="field-hint">{{ notifyItemDraft.method === 'GET' ? 'GET 请求不支持请求体模板。' : 'application/json 模板中的占位符会自动做 JSON 转义。' }}</p>
            </div>
            <div class="field">
              <button type="button" class="btn btn-ghost btn-sm" @click="toggleDraftHeaders">
                {{ notifyItemDraft.showHeaders ? '收起 Header' : '额外 Header' }}
              </button>
              <div v-if="notifyItemDraft.showHeaders" class="header-rows">
                <div v-for="(header, hIndex) in notifyItemDraft.headers || []" :key="hIndex" class="header-row">
                  <input v-model="header.key" class="input" maxlength="50" placeholder="Header 名称" />
                  <input v-model="header.value" class="input" maxlength="500" placeholder="Header 值" />
                  <button type="button" class="btn btn-ghost btn-icon" title="删除该 Header" @click="removeDraftHeader(hIndex)">
                    <svg viewBox="0 0 24 24" width="15" height="15" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><line x1="18" y1="6" x2="6" y2="18" /><line x1="6" y1="6" x2="18" y2="18" /></svg>
                  </button>
                </div>
                <button type="button" class="btn btn-ghost btn-sm" :disabled="(notifyItemDraft.headers || []).length >= 10" @click="addDraftHeader">添加 Header</button>
              </div>
            </div>
            <div class="notify-modal-actions">
              <button class="btn" :disabled="notifyItemWebhookTesting" @click="testNotifyItemWebhook">{{ notifyItemWebhookTesting ? '发送中…' : '测试发送' }}</button>
            </div>
          </template>

          <p v-if="notifyItemError" class="form-error">{{ notifyItemError }}</p>
          <div class="notify-modal-actions">
            <button class="btn btn-ghost" @click="closeNotifyItemEditor">取消</button>
            <button class="btn btn-primary" @click="saveNotifyItem">保存</button>
          </div>
        </div>
      </div>
    </div>
  </AdminShell>
</template>

<script setup lang="ts">
import { computed, onBeforeUnmount, onMounted, reactive, ref } from 'vue'
import { http, type NotifyItem, type SiteSettings } from '../api/http'
import AdminShell from '../components/AdminShell.vue'
import ToggleSwitch from '../components/ToggleSwitch.vue'
import SelectDropdown from '../components/SelectDropdown.vue'
import PlaceholderNotes from '../components/PlaceholderNotes.vue'
import Spinner from '../components/Spinner.vue'
import { showToast } from '../toast'
import { confirmDialog } from '../confirm'

const defaults: SiteSettings = {
  site_title: 'Wxuann QR Service',
  enable_sms: '1',
  enable_email: '1',
  notify_sms_template: '{{TAG}}物品遗落，请联系我（SN：{{SN}}）。请拾到者具体告知拾取位置及如何找回。',
  notify_email_subject: '物品遗落，请联系我',
  notify_email_template: '{{TAG}}物品遗落，请联系我（SN：{{SN}}）。请拾到者具体告知拾取位置及如何找回。',
  notify_email_html: '0',
  notify_items: [],
  smtp_host: '',
  smtp_port: '465',
  smtp_user: '',
  smtp_pass: '',
  smtp_from: '',
  smtp_secure: '1',
  smtp_pass_set: false
}

const form = reactive<SiteSettings>({ ...defaults })
const loading = ref(false)
const ready = ref(false)
const loadError = ref('')

const notifyOpen = ref(false)
const notifyStep = ref<'pick' | 'sms' | 'email'>('pick')
const notifyMethod = ref('')
const notifyOptions = [
  { label: '手机短信', value: 'sms' },
  { label: '邮箱', value: 'email' }
]
const notifyTypeOptions = [
  { label: '邮箱', value: 'email' },
  { label: 'WebHook', value: 'webhook' }
]
const methodOptions = ['GET', 'POST', 'PUT', 'PATCH'].map((m) => ({ label: m, value: m }))
const smtpSecureOptions = [
  { label: 'SSL（465 端口）', value: '1' },
  { label: 'STARTTLS（587 端口）', value: '0' }
]
const contentTypeOptions = [
  { label: 'application/json', value: 'application/json' },
  { label: 'multipart/form-data', value: 'multipart/form-data' }
]
const webhookBodyPlaceholder = '{"msgtype":"text","text":{"content":"{{TAG}} 物品遗落，请联系我（SN：{{SN}}）"}}'

const modalTitle = computed(() => {
  switch (notifyStep.value) {
    case 'sms':
      return '配置手机短信'
    case 'email':
      return '配置邮箱'
    default:
      return '选择通知方式'
  }
})

const hasConfiguredNotify = computed(() => {
  const sms = form.enable_sms === '1' && !!String(form.contact_phone || '').trim()
  const email = form.enable_email === '1' && !!String(form.contact_email || '').trim()
  return sms || email
})

const smtpStatusText = computed(() => {
  const host = String(form.smtp_host || '').trim()
  if (!host) return '当前未配置 SMTP 网关，仅生成内容用于预览，不会实际发送。'
  return `已配置 SMTP 网关（${host}），资产遗失时邮件将真实发送；可点击「发送测试邮件」验证。`
})

const smsOn = computed(() => form.enable_sms === '1' && !!String(form.contact_phone || '').trim())
const emailOn = computed(() => form.enable_email === '1' && !!String(form.contact_email || '').trim())
const webhookOn = computed(() => webhookCount.value > 0)
const webhookCount = computed(() => (form.notify_items || []).filter((item) => item.type === 'webhook' && item.enabled && !!String(item.url || '').trim()).length)
const smtpOn = computed(() => !!String(form.smtp_host || '').trim())

function openNotifyModal() {
  notifyMethod.value = ''
  notifyStep.value = 'pick'
  previewResult.value = null
  notifyOpen.value = true
}

function closeNotifyModal() {
  notifyOpen.value = false
  previewResult.value = null
}

function enterNotifyConfig() {
  if (!notifyMethod.value) return
  notifyStep.value = notifyMethod.value as 'pick' | 'sms' | 'email'
  previewResult.value = null
}

// 通知管理：通知方式列表（添加 / 修改 / 删除，同一类型可配置多条）
const notifyItemDraft = reactive<NotifyItem>({
  type: 'email',
  name: '',
  enabled: true,
  subject: '',
  template: '',
  html: false,
  url: '',
  method: 'POST',
  contentType: 'application/json',
  body: '',
  headers: [],
  showHeaders: false
})
const notifyEditOpen = ref(false)
const editingNotifyItemIndex = ref(-1)
const notifyItemError = ref('')
const notifyItemPreview = ref<{ subject: string; note: string; text: string; html?: boolean } | null>(null)
const notifyItemTesting = ref(false)
const notifyItemWebhookTesting = ref(false)

const notifyItemList = computed(() => form.notify_items ?? [])

function cloneNotifyItem(item: NotifyItem): NotifyItem {
  return {
    type: item.type,
    name: String(item.name ?? ''),
    enabled: item.enabled !== false,
    subject: String(item.subject ?? ''),
    template: String(item.template ?? ''),
    html: item.html === true,
    url: String(item.url ?? ''),
    method: item.method || 'POST',
    contentType: item.contentType || 'application/json',
    body: String(item.body ?? ''),
    headers: Array.isArray(item.headers) ? item.headers.map((h) => ({ key: String(h.key ?? ''), value: String(h.value ?? '') })) : [],
    showHeaders: !!item.showHeaders
  }
}

function resetNotifyItemDraft() {
  Object.assign(notifyItemDraft, {
    type: 'email',
    name: '',
    enabled: true,
    subject: '',
    template: '',
    html: false,
    url: '',
    method: 'POST',
    contentType: 'application/json',
    body: '',
    headers: [],
    showHeaders: false
  })
}

function openAddNotifyItem() {
  resetNotifyItemDraft()
  editingNotifyItemIndex.value = -1
  notifyItemError.value = ''
  notifyItemPreview.value = null
  notifyEditOpen.value = true
}

function openEditNotifyItem(index: number) {
  const item = (form.notify_items || [])[index]
  if (!item) return
  Object.assign(notifyItemDraft, cloneNotifyItem(item))
  editingNotifyItemIndex.value = index
  notifyItemError.value = ''
  notifyItemPreview.value = null
  notifyEditOpen.value = true
}

function closeNotifyItemEditor() {
  notifyEditOpen.value = false
  notifyItemError.value = ''
  notifyItemPreview.value = null
}

function validateNotifyItem(): string {
  const name = String(notifyItemDraft.name || '').trim()
  if (!name) return '备注名称不能为空'
  if (name.length > 50) return '备注名称不能超过 50 个字符'
  if (notifyItemDraft.type === 'email') {
    const template = String(notifyItemDraft.template || '').trim()
    if (!template) return '邮件内容模板不能为空'
    if (template.length > 20000) return '邮件内容模板不能超过 20000 个字符'
    if (String(notifyItemDraft.subject || '').trim().length > 200) return '邮件主题不能超过 200 个字符'
  } else {
    const url = String(notifyItemDraft.url || '').trim()
    if (!url) return 'Post URL 不能为空'
    if (!/^https?:\/\/[^\s]+$/i.test(url) || url.length > 500) return 'Post URL 必须是合法的 http(s) 地址'
    if (!['GET', 'POST', 'PUT', 'PATCH'].includes(String(notifyItemDraft.method || ''))) return 'HTTP 方法不支持'
    if (notifyItemDraft.method === 'GET' && String(notifyItemDraft.body || '').trim()) return 'GET 方法不支持请求体模板'
    if (!['application/json', 'multipart/form-data'].includes(String(notifyItemDraft.contentType || ''))) return '请求体类型不支持'
    if (String(notifyItemDraft.body || '').length > 20000) return '请求体模板不能超过 20000 个字符'
    const headers = notifyItemDraft.headers || []
    if (headers.length > 10) return '额外 Header 最多 10 组'
    for (const header of headers) {
      if (!String(header.key || '').trim()) return 'Header 名称不能为空'
      if (String(header.key || '').trim().length > 50) return 'Header 名称不能超过 50 个字符'
      if (String(header.value || '').length > 500) return 'Header 值不能超过 500 个字符'
    }
  }
  return ''
}

function saveNotifyItem() {
  const error = validateNotifyItem()
  if (error) {
    notifyItemError.value = error
    return
  }
  const isEdit = editingNotifyItemIndex.value >= 0
  const item: NotifyItem = {
    type: notifyItemDraft.type,
    name: String(notifyItemDraft.name || '').trim(),
    enabled: notifyItemDraft.enabled !== false
  }
  if (item.type === 'email') {
    item.subject = String(notifyItemDraft.subject || '').trim()
    item.template = String(notifyItemDraft.template || '').trim()
    item.html = notifyItemDraft.html === true
  } else {
    item.url = String(notifyItemDraft.url || '').trim()
    item.method = notifyItemDraft.method || 'POST'
    item.contentType = notifyItemDraft.contentType || 'application/json'
    item.body = String(notifyItemDraft.body || '')
    item.headers = (notifyItemDraft.headers || []).map((h) => ({ key: String(h.key || '').trim(), value: String(h.value || '') }))
  }
  if (!Array.isArray(form.notify_items)) form.notify_items = []
  if (isEdit) {
    form.notify_items[editingNotifyItemIndex.value] = item
  } else {
    form.notify_items.push(item)
  }
  notifyEditOpen.value = false
  notifyItemError.value = ''
  notifyItemPreview.value = null
  showToast(isEdit ? '已更新通知方式，保存设置后生效' : '已添加通知方式，保存设置后生效')
}

async function removeNotifyItem(index: number) {
  const items = form.notify_items || []
  const item = items[index]
  if (!item) return
  const ok = await confirmDialog({
    title: '删除通知方式',
    message: `确定删除通知「${item.name || `#${index + 1}`}」吗？删除后保存设置才会生效。`,
    confirmText: '删除',
    danger: true
  })
  if (!ok) return
  items.splice(index, 1)
  showToast('已删除该通知方式')
}

function notifyItemSummary(item: NotifyItem): string {
  if (item.type === 'email') {
    const subject = String(item.subject || '').trim() || '物品遗落，请联系我'
    return `发送至网站「联系邮箱」${item.html ? ' · HTML' : ''} · 主题「${subject}」`
  }
  return `${String(item.method || 'POST').toUpperCase()} ${String(item.url || '').trim() || '未填写 Post URL'}${item.contentType ? ' · ' + item.contentType : ''}`
}

async function testNotifyItemEmail(send: boolean) {
  if (notifyItemTesting.value) return
  notifyItemTesting.value = true
  notifyItemError.value = ''
  try {
    const { data } = await http.post('/admin/settings/notifications/test', {
      method: 'email',
      send: send || undefined,
      html: notifyItemDraft.html === true,
      subject: String(notifyItemDraft.subject || ''),
      template: String(notifyItemDraft.template || '')
    })
    notifyItemPreview.value = {
      subject: data.subject || '',
      note: data.message || '',
      text: data.rendered || '',
      html: !!data.html
    }
  } catch (e: any) {
    showToast(e.response?.data?.message || '生成预览失败，请稍后重试', { type: 'error' })
  } finally {
    notifyItemTesting.value = false
  }
}

async function testNotifyItemWebhook() {
  const error = validateNotifyItem()
  if (error) {
    notifyItemError.value = error
    return
  }
  if (notifyItemWebhookTesting.value) return
  notifyItemWebhookTesting.value = true
  notifyItemError.value = ''
  try {
    const { data } = await http.post('/admin/settings/notifications/test', {
      method: 'webhook',
      webhook: {
        name: String(notifyItemDraft.name || '').trim(),
        url: String(notifyItemDraft.url || '').trim(),
        method: notifyItemDraft.method || 'POST',
        contentType: notifyItemDraft.contentType || 'application/json',
        body: String(notifyItemDraft.body || ''),
        headers: (notifyItemDraft.headers || []).map((h) => ({ key: String(h.key || '').trim(), value: String(h.value || '') }))
      }
    })
    showToast(`WebHook 测试发送成功，HTTP ${data.status}`)
  } catch (e: any) {
    showToast(e.response?.data?.message || 'WebHook 测试发送失败，请检查 Post URL 与网络', { type: 'error' })
  } finally {
    notifyItemWebhookTesting.value = false
  }
}

function addDraftHeader() {
  if (!Array.isArray(notifyItemDraft.headers)) notifyItemDraft.headers = []
  if (notifyItemDraft.headers.length >= 10) return
  notifyItemDraft.headers.push({ key: '', value: '' })
}

function removeDraftHeader(index: number) {
  if (Array.isArray(notifyItemDraft.headers)) notifyItemDraft.headers.splice(index, 1)
}

function toggleDraftHeaders() {
  notifyItemDraft.showHeaders = !notifyItemDraft.showHeaders
}

const smtpOpen = ref(false)
const testingSms = ref(false)
const testingEmail = ref(false)

const previewResult = ref<{ subject: string; note: string; text: string; html?: boolean } | null>(null)

async function testSms() {
  if (testingSms.value) return
  testingSms.value = true
  try {
    const { data } = await http.post('/admin/settings/notifications/test', {
      method: 'sms',
      template: form.notify_sms_template ?? ''
    })
    previewResult.value = {
      subject: '',
      note: data.message || '',
      text: data.rendered || ''
    }
  } catch (e: any) {
    showToast(e.response?.data?.message || '生成预览失败，请稍后重试', { type: 'error' })
  } finally {
    testingSms.value = false
  }
}

async function testEmail(send: boolean) {
  if (testingEmail.value) return
  testingEmail.value = true
  try {
    const { data } = await http.post('/admin/settings/notifications/test', {
      method: 'email',
      send: send || undefined,
      html: form.notify_email_html === '1',
      subject: form.notify_email_subject ?? '',
      template: form.notify_email_template ?? ''
    })
    previewResult.value = {
      subject: data.subject || '',
      note: data.message || '',
      text: data.rendered || '',
      html: !!data.html
    }
  } catch (e: any) {
    showToast(e.response?.data?.message || '生成预览失败，请稍后重试', { type: 'error' })
  } finally {
    testingEmail.value = false
  }
}

async function loadSettings() {
  try {
    const { data } = await http.get<SiteSettings>('/admin/settings')
    Object.assign(form, data)
    if (!Array.isArray(form.notify_items)) form.notify_items = []
    smtpOpen.value = !!String(form.smtp_host || '').trim()
    ready.value = true
    loadError.value = ''
  } catch (e: any) {
    loadError.value = e.response?.data?.message || '网站设置加载失败，请稍后重试'
    ready.value = true
  }
}

function reloadSettings() {
  ready.value = false
  loadError.value = ''
  loadSettings()
}

function onSaveShortcut(e: KeyboardEvent) {
  if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && (e.key === 's' || e.key === 'S')) {
    e.preventDefault()
    if (ready.value && !loadError.value) {
      saveSettings()
    }
  }
}

async function saveSettings(): Promise<boolean> {
  if (loading.value) return false
  loading.value = true
  try {
    await http.put('/admin/settings', form)
    showToast('网站信息已保存')
    await loadSettings()
    return true
  } catch (e: any) {
    showToast(e.response?.data?.message || '保存失败，请稍后重试', { type: 'error' })
    return false
  } finally {
    loading.value = false
  }
}

function saveNotifyConfig() {
  closeNotifyModal()
  showToast('配置已暂存，点击「保存设置」后生效')
}

function resetForm() {
  Object.assign(form, defaults)
  showToast('已恢复为默认值')
}

const passForm = reactive({
  oldPassword: '',
  newPassword: '',
  confirmPassword: ''
})
const passError = ref('')
const passSaving = ref(false)

async function changePassword() {
  if (passSaving.value) return
  passError.value = ''
  if (!passForm.oldPassword) {
    passError.value = '请输入当前密码'
    return
  }
  if (passForm.newPassword.length < 8 || passForm.newPassword.length > 72) {
    passError.value = '新密码长度需为 8-72 个字符'
    return
  }
  if (passForm.newPassword !== passForm.confirmPassword) {
    passError.value = '两次输入的新密码不一致'
    return
  }
  passSaving.value = true
  try {
    const { data } = await http.post('/admin/settings/password', {
      oldPassword: passForm.oldPassword,
      newPassword: passForm.newPassword
    })
    showToast(data.message || '密码已修改', { type: 'success' })
    passForm.oldPassword = ''
    passForm.newPassword = ''
    passForm.confirmPassword = ''
  } catch (e: any) {
    passError.value = e.response?.data?.message || '修改失败，请稍后重试'
  } finally {
    passSaving.value = false
  }
}

onMounted(loadSettings)
window.addEventListener('keydown', onSaveShortcut)
onBeforeUnmount(() => {
  window.removeEventListener('keydown', onSaveShortcut)
})
</script>

<style scoped>
.settings-card {
  display: flex;
  flex-direction: column;
  gap: 14px;
  min-width: 0;
}

.settings-layout {
  display: grid;
  grid-template-columns: minmax(0, 1fr) 320px;
  gap: 16px;
  align-items: start;
}

.settings-main {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
}

.settings-aside {
  display: flex;
  flex-direction: column;
  gap: 16px;
  min-width: 0;
  position: sticky;
  top: 0;
}

.section-title {
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.section-title h3 {
  font-size: 17px;
  font-weight: 600;
}
.section-title p {
  font-size: 13px;
  color: var(--ink-subtle);
}

.settings-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 14px 18px;
}
.settings-grid .field { margin-bottom: 0; }
.field-wide {
  grid-column: 1 / -1;
}

.toggle-row {
  display: inline-flex;
  align-items: center;
  gap: 10px;
}

.toggle-text {
  font-size: 13px;
  color: var(--ink-subtle);
}

.form-error {
  font-size: 13px;
  color: var(--danger-text);
  margin: 0;
}

.settings-actions {
  display: flex;
  justify-content: flex-end;
  padding-top: 4px;
}

/* 固定右下角保存按钮 */
.save-actions {
  position: fixed;
  right: 24px;
  bottom: 24px;
  z-index: 10;
  display: flex;
  justify-content: flex-end;
}
.save-actions .btn {
  box-shadow: 0 8px 24px rgba(0, 0, 0, 0.28);
}

/* Ctrl+S 键帽 */
.kbd-group {
  display: inline-flex;
  align-items: center;
  gap: 5px;
  font-family: var(--font-mono);
}
.kbd-inline {
  margin-left: 10px;
  vertical-align: middle;
}
.kbd-key {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  min-width: 20px;
  height: 20px;
  padding: 0 6px;
  border-radius: 5px;
  border: 1px solid rgba(255, 255, 255, 0.4);
  background: rgba(255, 255, 255, 0.14);
  font-size: 11px;
  font-weight: 600;
  letter-spacing: 0.3px;
  line-height: 1;
}
.kbd-plus {
  font-size: 12px;
  line-height: 1;
  color: rgba(255, 255, 255, 0.75);
}
.save-hint {
  display: flex;
  align-items: center;
  gap: 10px;
  font-size: 13px;
  color: var(--ink);
}
.save-hint .kbd-key {
  border-color: var(--hairline-strong);
  background: var(--surface-2);
  color: var(--ink);
}
.save-hint .kbd-plus {
  color: var(--ink-subtle);
}

/* 通知状态列表 */
.status-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
  list-style: none;
  margin: 0;
  padding: 0;
}
.status-row {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.status-dot {
  flex: none;
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--ink-tertiary);
}
.status-dot.on {
  background: var(--success);
  box-shadow: 0 0 0 3px color-mix(in srgb, var(--success) 18%, transparent);
}
.status-name {
  flex: none;
  font-size: 13px;
  color: var(--ink-muted);
  width: 64px;
}
.status-detail {
  flex: 1;
  min-width: 0;
  font-size: 12.5px;
  color: var(--ink-subtle);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}

.state-card {
  align-items: center;
  text-align: center;
  color: var(--ink-subtle);
  min-height: 160px;
  justify-content: center;
}
.state-card.error-card { border-color: var(--danger-border); }
.state-title { font-size: 14px; font-weight: 600; color: var(--ink); }
.state-desc { margin-top: 2px; font-size: 13px; color: var(--ink-subtle); }
.state-card .btn { margin-top: 8px; }

/* 通知管理 */
.notify-overview {
  display: flex;
  flex-direction: column;
  gap: 12px;
  min-height: 96px;
  justify-content: center;
}
.notify-empty {
  display: flex;
  align-items: center;
  justify-content: center;
  min-height: 56px;
  border: 1px dashed var(--border);
  border-radius: 8px;
  color: var(--ink-subtle);
  font-size: 13px;
}
.notify-summary {
  display: flex;
  flex-wrap: wrap;
  gap: 8px;
}
.notify-chip {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  font-size: 12.5px;
  color: var(--ink-muted);
  background: var(--surface-2);
  border: 1px solid var(--border);
  border-radius: 999px;
  padding: 4px 12px;
  max-width: 100%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.notify-toolbar {
  display: flex;
  align-items: center;
  justify-content: flex-end;
  gap: 10px;
}

/* 通知配置弹窗 */
.notify-modal {
  width: 600px;
  max-width: calc(100vw - 32px);
  max-height: 86vh;
  gap: 14px;
  overflow: hidden;
}
.notify-modal-head {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  flex: none;
}
.notify-modal-head h3 {
  margin: 0;
}
.notify-modal-close {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  width: 28px;
  height: 28px;
  background: transparent;
  border: 1px solid transparent;
  border-radius: 4px;
  color: var(--ink-subtle);
  cursor: pointer;
  transition: background 0.15s, color 0.15s;
}
.notify-modal-close:hover {
  background: var(--surface-2);
  color: var(--ink);
}
.notify-modal-body {
  display: flex;
  flex-direction: column;
  gap: 14px;
  overflow-y: auto;
  min-height: 0;
  padding: 2px;
}
.notify-pick {
  display: flex;
  flex-direction: column;
  gap: 12px;
}
.notify-pick .notify-select {
  width: 100%;
}
.notify-modal-actions {
  display: flex;
  justify-content: flex-end;
  gap: 10px;
  padding-top: 4px;
}
.notify-config {
  display: flex;
  flex-direction: column;
  gap: 14px;
}

/* 通知管理：通知方式列表 */
.notify-item-list {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.notify-item-card {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 12px 14px;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--surface-1);
}
.notify-item-head {
  display: flex;
  align-items: center;
  gap: 10px;
  min-width: 0;
}
.notify-type-chip {
  flex: none;
  font-size: 12px;
  font-weight: 600;
  line-height: 1;
  padding: 4px 10px;
  border-radius: 999px;
  border: 1px solid var(--border);
  background: var(--surface-2);
  color: var(--ink-muted);
}
.notify-type-chip.email {
  color: var(--primary);
  border-color: color-mix(in srgb, var(--primary) 40%, transparent);
}
.notify-type-chip.webhook {
  color: var(--warning-text);
  border-color: color-mix(in srgb, var(--warning) 40%, transparent);
}
.notify-item-name {
  flex: 1;
  min-width: 0;
  font-size: 14px;
  font-weight: 600;
  color: var(--ink);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.notify-item-state {
  flex: none;
  font-size: 12px;
  color: var(--ink-tertiary);
}
.notify-item-state.on {
  color: var(--success);
}
.notify-item-tools {
  display: flex;
  align-items: center;
  gap: 8px;
  flex-shrink: 0;
}
.notify-item-summary {
  margin: 0;
  font-size: 12.5px;
  color: var(--ink-subtle);
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.notify-item-row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.required-mark {
  color: var(--danger-text);
  margin-left: 2px;
}
.webhook-row {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.smtp-panel {
  display: flex;
  flex-direction: column;
  gap: 12px;
  padding: 12px 14px;
  border: 1px solid var(--border);
  border-radius: 10px;
  background: var(--surface-1);
}
.smtp-grid {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.header-rows {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.header-row {
  display: flex;
  align-items: center;
  gap: 8px;
}
.header-row .input {
  flex: 1;
  min-width: 0;
}
.textarea {
  resize: vertical;
  min-height: 80px;
  line-height: 1.6;
  font-family: inherit;
}
.textarea.code {
  font-family: var(--font-mono, ui-monospace, SFMono-Regular, Consolas, monospace);
  font-size: 13px;
}
.btn-icon {
  padding: 6px;
  width: 32px;
  height: 32px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.notify-actions {
  display: flex;
  justify-content: flex-end;
}

/* 预览结果（弹窗内联） */
.preview-result {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 12px 14px;
  border: 1px solid var(--border);
  border-radius: 8px;
  background: var(--surface-1);
}
.preview-subject {
  margin: 0;
  font-size: 13px;
  color: var(--ink-subtle);
}
.preview-note {
  margin: 0;
  font-size: 12.5px;
  color: var(--warning-text);
}
.preview-text {
  margin: 0;
  font-size: 14px;
  line-height: 1.7;
  color: var(--ink-muted);
  white-space: pre-line;
  word-break: break-word;
}
.preview-html {
  font-size: 14px;
  line-height: 1.7;
  color: var(--ink-muted);
  word-break: break-word;
}
.preview-html :deep(img),
.preview-html :deep(video),
.preview-html :deep(table) {
  max-width: 100%;
}
.preview-html :deep(p) {
  margin: 0 0 8px;
}
.preview-html :deep(a) {
  color: var(--primary);
}

@media (max-width: 1024px) {
  .settings-layout {
    grid-template-columns: minmax(0, 1fr);
  }
  .settings-aside {
    position: static;
  }
}

@media (max-width: 640px) {
  .settings-grid,
  .webhook-row,
  .notify-item-row,
  .smtp-grid {
    grid-template-columns: 1fr;
  }
  .save-actions {
    right: 16px;
    bottom: 16px;
  }
}
</style>
