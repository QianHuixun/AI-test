import { createRouter, createWebHistory } from "vue-router"

const routes = [
  {
    path: "/",
    redirect: "/overview"
  },
  {
    path: "/overview",
    name: "overview",
    component: () => import("../views/Overview.vue")
  },
  {
    path: "/building/:id",
    name: "building-detail",
    component: () => import("../views/BuildingDetail.vue"),
    props: true
  },
  {
    path: "/report",
    name: "report",
    component: () => import("../views/Report.vue")
  },
  {
    path: "/:pathMatch(.*)*",
    redirect: "/overview"
  }
]

export default createRouter({
  history: createWebHistory(),
  routes,
  scrollBehavior() {
    return { top: 0 }
  }
})
