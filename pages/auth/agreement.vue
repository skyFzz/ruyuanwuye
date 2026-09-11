<template>
	<scroll-view scroll-y class="agr ry-page">
		<text class="agr__h1">用户协议与隐私政策</text>
		<text class="agr__p">欢迎使用如元小程序。在使用我们的服务前，请您仔细阅读以下条款。</text>

		<text class="agr__h2">一、服务内容</text>
		<text class="agr__p">如元为您提供房源浏览、民宿预订、长租咨询、在线支付、账单查询、实名认证等服务。</text>

		<text class="agr__h2">二、个人信息收集与使用</text>
		<text class="agr__p">为完成预订与实名认证，我们会收集您的手机号、姓名、身份证信息。身份证号将加密存储，仅用于法律法规要求的实名核验，不会用于其他目的。</text>

		<text class="agr__h2">三、实名认证</text>
		<text class="agr__p">根据相关规定，在线签约及部分预订前需完成实名认证。您上传的身份证照片仅用于核验，妥善保管于受保护的服务器。</text>

		<text class="agr__h2">四、支付与账单</text>
		<text class="agr__p">支付通过微信支付 / 支付宝完成。账单信息在「我的-账单」中查询，合同信息为只读展示。</text>

		<text class="agr__h2">五、信息保护</text>
		<text class="agr__p">我们采取行业标准的安全措施保护您的信息。未经您同意，不会向第三方披露您的个人信息，法律法规另有规定的除外。</text>

		<text class="agr__note">本协议为示例文本，正式上线前请由法务确认并替换。</text>
	</scroll-view>
</template>

<script setup lang="ts"></script>

<style lang="scss" scoped>
@import '@/shared/theme/tokens.scss';
.agr { padding: $ry-space-lg; }
.agr__h1 { font-size: $ry-font-xl; font-weight: 700; display: block; margin-bottom: $ry-space-md; }
.agr__h2 { font-size: $ry-font-lg; font-weight: 600; display: block; margin: $ry-space-md 0 $ry-space-xs; color: $ry-color-primary; }
.agr__p { font-size: $ry-font-base; color: $ry-text-secondary; line-height: 1.8; display: block; }
.agr__note { display: block; margin-top: $ry-space-lg; color: $ry-text-placeholder; font-size: $ry-font-sm; }
</style>
