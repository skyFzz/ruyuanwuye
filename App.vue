<script setup lang="ts">
import { onLaunch } from '@dcloudio/uni-app'
import { useAuthStore } from '@/shared/stores/auth'
import { captureShareParams } from '@/shared/utils/share'

onLaunch((opts) => {
	// 启动时捕获分享归因参数（invite_uid / channel / scene），供注册时回传
	captureShareParams((opts as any)?.query)
	// 尝试用本地 token 恢复登录态；失败由各页守卫跳登录
	const auth = useAuthStore()
	auth.bootstrap()
})
</script>

<style lang="scss">
/* 全局样式：引入设计 token + wot-design-uni 主题 */
/* wot-design-uni 在 uni_modules/（非 node_modules），用 @/ 别名引入其 scss，避免裸包名解析失败 */
@import '@/shared/theme/tokens.scss';
@import '@/uni_modules/wot-design-uni/components/common/abstracts/variable.scss';

page {
	background-color: $ry-bg-base;
	color: $ry-text-primary;
	font-size: 28rpx;
	line-height: 1.6;
}

/* 通用工具类 */
.ry-page {
	min-height: 100vh;
	background-color: $ry-bg-base;
	box-sizing: border-box;
}
.ry-safe-bottom {
	padding-bottom: calc(env(safe-area-inset-bottom) + 16rpx);
}
</style>
