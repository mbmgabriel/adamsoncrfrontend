import Base from './Base';

export default class Auth extends Base {
  createResearch = async (data) => {
    return this.sendRequest({
      path: `/api/v1/research/create`,
      method: 'POST',
      data
    });
  };

  createFullResearch = async (data) => {
    return this.sendRequest ({
      path: `/api/v1/research/full/create`,
      method: 'POST',
      data
    })
  }

  createResearchInvestigators = async (data) => {
    return this.sendRequest({
      path: `/api/v1/research_investigators/create`,
      method: 'POST',
      data
    });
  };

  createEndorsement = async (data) => {
    return this.sendRequest({
      path: `/api/v1/endorsements/create`,
      method: 'POST',
      data
    })
  }

  createDocument = async ({ research_id, document_title_id, file }) => {
    const formData = new FormData();
    formData.append('document_filepath', file);

    return this.sendRequest({
      path: `/api/v1/research_documents/create/${research_id}/${document_title_id}`,
      method: 'POST',
      data: formData,
    });
  };

  createBudgetBreakdown = async (data) => {
    return this.sendRequest ({
      path: `/api/v1/budget_breakdowns/create`,
      method: 'POST',
      data
    })
  }

  fetchResearchById = async (id) => {
    return this.sendRequest({
      path: `/api/v1/research/${id}`,
      method: 'GET'
    })
  }

  fetchCategories = async (data) => {
    return this.sendRequest({
      path: `/api/v1/research_categories/all`,
      method: 'GET',
    });
  };

  fetchEndorsementRepresentative = async () => {
    return this.sendRequest({
      path: `/api/v1/endorsement_representatives/all`,
      method: 'GET'
    })
  }

  fetchDocumentTypes = async () => {
    return this.sendRequest({
      path: `/api/v1/document_types/all`,
      method: 'GET'
    })
  }

  destroyResearch = async (id) => {
    return this.sendRequest({
      path: `/api/v1/research/${id}`,
      method: 'DELETE'
    })
  }

  fetchResearchByID = async (id) => {
    return this.sendRequest ({
      path: `/api/v1/research/${id}`,
      method: 'GET'
    })
  }

  fetchResearchDetails = async () => {
    return this.sendRequest ({
      path: `/api/v1/research/details/all`,
      method: 'GET'
    })
  }

  fetchDepartments = async () => {
    const response = await this.sendRequest({path: '/api/v1/organization', method: 'GET'});
    if (!response.ok) return response;
    const { colleges = [], departments = [] } = response.data;
    return {...response, data: {Departments: [
      ...departments.map(d => ({...d, dept_desc: colleges.find(c => c.id === d.college_id)?.name || d.dept_desc})),
      ...colleges.filter(c => !departments.some(d => d.college_id === c.id)).map(c => ({college_id:c.id, dept_desc:c.name, dept_name:''})),
    ]}};
  }

  fetchStatus = async () => {
    return this.sendRequest ({
      path: `/api/v1/status_tables/all`,
      method: 'GET'
    })
  }

  fetchWorkflow = (id) => this.sendRequest({ path: `/api/v1/research/${id}/workflow`, method: 'GET' });
  fetchUrbMembers = () => this.sendRequest({ path: '/api/v1/research/urb-members', method: 'GET' });
  assignUrbMembers = (id, member_ids) => this.sendRequest({ path: `/api/v1/research/${id}/urb-members`, method: 'PUT', data: { member_ids } });
  reviewResearch = (id, action, remarks = '', reviewedSections) => this.sendRequest({ path: `/api/v1/research/${id}/review`, method: 'PUT', data: { action, remarks, ...(reviewedSections ? { reviewed_sections: reviewedSections } : {}) } });
  completeResearch = (id) => this.sendRequest({ path: `/api/v1/research/${id}/complete`, method: 'PUT' });
  resubmitResearch = (id, data) => this.sendRequest({ path: `/api/v1/research/${id}/resubmit`, method: 'PUT', data });

  updateResearchStatus = async (id, status_id) => {
    return this.sendRequest ({
      path: `/api/v1/research/status/${id}/${status_id}`,
      method: 'PUT',
    })
  }

  updateEndorsementStatus = async (research_id, form_type_id, data) => {
    return this.sendRequest ({
      path: `/api/v1/endorsements/status/${research_id}/${form_type_id}`,
      method: 'PUT',
      data
    })
  }

  getAllEndorsementComments = async (research_id) => {
    return this.sendRequest ({
      path: `/api/v1/endorsements/formtype/1/research/${research_id}`,
      method: 'GET'
    })
  }

  getBudgetBreakdownById = async (id) => {
    return this.sendRequest ({
      path: `/api/v1/budget_breakdowns/${id}`,
      method: 'GET'
    })
  }

  getBreakdownDetails = async () => {
    return this.sendRequest ({
      path: `/api/v1/budget_breakdown_details/all`,
      method: 'GET'
    })
  }

  getResearchById = async (id) => {
    return this.sendRequest ({
      path: `/api/v1/research/${id}`,
      method: 'GET'
    })
  }

}
