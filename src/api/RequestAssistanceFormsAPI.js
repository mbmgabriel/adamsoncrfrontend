import Base from "./Base";
import { viewAttachment } from "../utils/viewAttachment";

export default class RequestAssistanceFormsAPI extends Base {
  fetchProofs = async () =>
    this.sendRequest({
      path: "/api/v1/s-assistance-form-proofs/all",
    });

  fetchUserApplications = async () =>
    this.sendRequest({
      path: "/api/v1/request-assistance-forms/user",
    });

  fetchApplicationsForReview = async () =>
    this.sendRequest({
      path: "/api/v1/request-assistance-forms/all",
    });

  createApplication = async (data, attachments = {}) => {
    let payload = data;
    if (Object.keys(attachments).length) {
      payload = new FormData();
      payload.append("application", JSON.stringify(data));
      Object.entries(attachments).forEach(([proofId, file]) => payload.append(`proof_attachment_${proofId}`, file));
    }
    return this.sendRequest({
      path: "/api/v1/request-assistance-forms/create",
      method: "POST",
      data: payload,
    });
  };

  viewAttachment = (id, name, proofId) => viewAttachment(`/api/v1/request-assistance-forms/${id}${proofId ? `/proofs/${proofId}` : ""}/attachment`);
}
