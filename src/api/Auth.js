import Base from './Base';

export default class Auth extends Base {
  login = async data => {
    return this.sendRequest({
      path: `/api/v1/user/login`,
      method: 'POST',
      data,
    });
  };

  registrationOptions = () => this.sendRequest({ path: '/api/v1/user/register/researcher' });

  registerResearcher = data => this.sendRequest({
    path: '/api/v1/user/register/researcher',
    method: 'POST',
    data,
  });

  validateUrbInvitation = token => this.sendRequest({ path: '/api/v1/user/urb-invitations/validate', method: 'POST', data: { token } });
  registerUrb = data => this.sendRequest({ path: '/api/v1/user/register/urb', method: 'POST', data });

  profile = async (id) => {
    return this.sendRequest({
      path: `/api/v1/user/${id}`,
      method: 'GET'
    });
  };

  fetchResearches = async () => {
    return this.sendRequest({
      path: `/api/v1/research/all`,
      method: 'GET'
    })
  }

}
