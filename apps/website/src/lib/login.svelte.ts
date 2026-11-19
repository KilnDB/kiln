export const loginModal = $state({ open: false });

export const openLogin = () => {
    loginModal.open = true;
};

export const closeLogin = () => {
    loginModal.open = false;
};
