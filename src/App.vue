<template>
  <div class="app-shell">
    <header class="app-header">
      <RouterLink class="brand" to="/overview" aria-label="返回总览页">
        <span class="brand-mark">能</span>
        <span>
          <strong>校园能耗平台</strong>
          <small>教学楼水电可视化</small>
        </span>
      </RouterLink>

      <nav class="main-nav" aria-label="主导航">
        <RouterLink to="/overview">总览</RouterLink>
        <RouterLink to="/report">数据上报</RouterLink>
      </nav>
    </header>

    <main class="page-shell">
      <RouterView />
    </main>
  </div>
</template>
