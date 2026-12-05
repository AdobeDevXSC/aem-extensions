/*
Copyright 2023 Adobe
All Rights Reserved.

NOTICE: Adobe permits you to use, modify, and distribute this file in
accordance with the terms of the Adobe license agreement accompanying
it.
*/
import loadingIcon from '../media/icon-loading.svg';

function Loading() {
  return (
    <div className="loading">
      <img src={loadingIcon} alt="Loading..." />
    </div>
  );
}

export default Loading;
