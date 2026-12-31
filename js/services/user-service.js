
let userService;

class UserService {
    currentUser = {};

    constructor()
    {
        this.loadUser();
    }

    getHeader()
    {
        if(this.currentUser.token) {
            return {
                    'Authorization': `Bearer ${this.currentUser.token}`
            };
        }

        return {};
    }

    saveUser(user)
    {
        this.currentUser = {
            token: user.token,
            userId: user.user.id,
            username: user.user.username,
            role: user.user.authorities?.some(a => a.name === 'ROLE_ADMIN') ? 'ROLE_ADMIN' : 'ROLE_USER'
        }
        sessionStorage.setItem('user', JSON.stringify(this.currentUser));
    }

    loadUser()
    {
        // Discard legacy persistent sessions; users sign in once after upgrade.
        try {
            localStorage.removeItem('user');
            const saved = JSON.parse(sessionStorage.getItem('user') || 'null');
            if (saved && typeof saved.token === 'string' && saved.token.length > 0 &&
                typeof saved.username === 'string' && Number.isInteger(saved.userId)) {
                this.currentUser = saved;
                axios.defaults.headers.common.Authorization = `Bearer ${saved.token}`;
            } else {
                sessionStorage.removeItem('user');
            }
        } catch (error) {
            this.currentUser = {};
            try { sessionStorage.removeItem('user'); } catch (_) {}
        }
    }

    getHeaders()
    {
        const headers = {
            'Content-Type': 'application/json'
        }

        if(this.currentUser.token)
        {
            headers.Authorization = `Bearer ${this.currentUser.token}`;
        }

        return headers;
    }

    getUserName()
    {
        return this.isLoggedIn() ? this.currentUser.username : '';
    }

    isLoggedIn()
    {
        return typeof this.currentUser.token === 'string' && this.currentUser.token.length > 0;
    }

    getCurrentUser()
    {
        return this.currentUser;
    }

    setHeaderLogin()
    {
        const user = {
                username: this.getUserName(),
                loggedin: this.isLoggedIn(),
                loggedout: !this.isLoggedIn()
            };

        templateBuilder.build('header', user, 'header-user', () => {
            if (typeof cartService !== 'undefined' && cartService) cartService.updateCartDisplay();
            const search = document.getElementById("store-search");
            if (search) search.value = storeRouter.getRoute().params.get("search") || "";
        });
    }

    register(username, password, confirm)
    {
        return axios.post(`${config.baseUrl}/register`, {
            username, password, confirmPassword: confirm
        });
    }

    login (username, password)
    {
        const url = `${config.baseUrl}/login`;
        const login = {
            username: username,
            password: password
        };

        axios.post(url, login)
            .then(response => {
                this.saveUser(response.data)
                this.setHeaderLogin();

                axios.defaults.headers.common.Authorization = `Bearer ${this.currentUser.token}`;
                productService.enableButtons();
                cartService.loadCart();
                storeRouter.afterLogin();
            })
            .catch(error => {
                const data = {
                    error: "Login failed."
                };

                templateBuilder.append("error", data, "errors")
            })
    }

    // A late response from an earlier session must not sign out a new user.
    handleUnauthorized(error, requestToken)
    {
        if (error.response?.status !== 401) return false;
        if (requestToken && this.currentUser.token === requestToken)
        {
            this.logout();
            storefrontMotion.notify("Session ended", "Please sign in again to continue.", "error");
            showLoginForm();
        }
        return true;
    }

    logout()
    {
        sessionStorage.removeItem('user');
        localStorage.removeItem('user');
        delete axios.defaults.headers.common.Authorization;
        this.currentUser = {};
        cartService.cart = {items: [], total: 0};
        storeRouter.clearReceipts();
        storeRouter.navigate("home", {}, true);

        this.setHeaderLogin();

        productService.enableButtons();
    }

}

document.addEventListener('DOMContentLoaded', () => {
    userService = new UserService();
    userService.setHeaderLogin();
});
