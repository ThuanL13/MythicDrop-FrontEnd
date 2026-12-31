let profileService;

class ProfileService
{
    loadProfile()
    {
        const url = `${config.baseUrl}/profile`;

        const token = userService.getCurrentUser().token;
        axios.get(url, {headers: userService.getHeader()})
             .then(response => {
                 if (userService.getCurrentUser().token === token && storeRouter.getRoute().page === "profile")
                     templateBuilder.build("profile", response.data, "main")
             })
             .catch(error => {
                 if (userService.handleUnauthorized(error, token)) return;
                 if (userService.getCurrentUser().token !== token || storeRouter.getRoute().page !== "profile") return;
                 const data = {
                     error: "Load profile failed."
                 };

                 templateBuilder.append("error", data, "errors")
             })
    }

    updateProfile(profile)
    {

        const url = `${config.baseUrl}/profile`;

        const token = userService.getCurrentUser().token;
        axios.put(url, profile, {headers: userService.getHeader()})
             .then(() => {
                 if (userService.getCurrentUser().token !== token || storeRouter.getRoute().page !== "profile") return;
                 const data = {
                     message: "The profile has been updated."
                 };

                 templateBuilder.append("message", data, "errors")
             })
             .catch(error => {
                 if (userService.handleUnauthorized(error, token)) return;
                 if (userService.getCurrentUser().token !== token || storeRouter.getRoute().page !== "profile") return;
                 const data = {
                     error: "Save profile failed."
                 };

                 templateBuilder.append("error", data, "errors")
             })
    }
}

document.addEventListener("DOMContentLoaded", () => {
   profileService = new ProfileService();
});
