import Base from "./Base";
export default class DashboardAPI extends Base {
  analytics = (filter = { period: "all" }) =>
    this.sendRequest({
      path: `/api/v1/dashboard/analytics?${new URLSearchParams(filter).toString()}`,
    });
}
