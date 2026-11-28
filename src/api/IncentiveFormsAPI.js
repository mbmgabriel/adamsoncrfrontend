import { viewAttachment } from "../utils/viewAttachment";
import Base from "./Base";

export default class IncentiveFormsAPI extends Base {
  fetchIncentiveTypes = async () =>
    this.sendRequest({
      path: "/api/v1/s-incentive-types/all",
    });

  fetchAttachmentInfos = async () =>
    this.sendRequest({
      path: "/api/v1/s-attachment-infos/all",
    });

  fetchPeerReviewProofs = async () =>
    this.sendRequest({
      path: "/api/v1/s-peer-review-proof/all",
    });

  fetchUserApplications = async () =>
    this.sendRequest({
      path: "/api/v1/incentive-forms/user",
    });

  fetchApplicationsForReview = async () =>
    this.sendRequest({
      path: "/api/v1/incentive-forms/all",
    });

  createApplication = async (data, files = {}) => {
    let payload = data;
    if (Object.keys(files).length) {
      payload = new FormData();
      payload.append('application', JSON.stringify(data));
      Object.entries(files).forEach(([key, file]) => payload.append(`item_${key}`, file));
    }
    return this.sendRequest({ path: '/api/v1/incentive-forms/create', method: 'POST', data: payload });
  };

  viewAttachment = (id, file) => viewAttachment(`/api/v1/incentive-forms/${id}/files/${encodeURIComponent(file.item_key)}`);
}
